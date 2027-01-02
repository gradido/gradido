// AI-GENERATED — not an architecture reference
// Unit test: may the member start, what do their entries become, is there room in the month, and
// what is filed.
import type { DbFullUser } from 'database'
import { FirstCreationStatus, GradidoUnit } from 'shared'

const mockLogger = { info: jest.fn() }
const mockDatabase = {
  dbCountUserTypedContributionsByUserId: jest.fn(),
  dbUpdateUserFirstCreationStatus: jest.fn(),
}
const mockOpenCreationSums = jest.fn()
const mockCreateUserContribution = jest.fn()
const mockValidateContribution = jest.fn()

jest.mock('log4js', () => ({ getLogger: () => mockLogger }))
jest.mock('database', () => ({
  ...mockDatabase,
  contributionsRepro: () => ({ openCreationSums: mockOpenCreationSums }),
}))
// The locale key stands for the sentence.
jest.mock('core', () => ({ translateForLocale: (_language: string, key: string) => key }))
jest.mock('@/graphql/resolver/util/createUserContribution', () => ({
  createUserContribution: mockCreateUserContribution,
}))
jest.mock('@/graphql/resolver/util/creations', () => ({
  validateContribution: mockValidateContribution,
}))

let submitter: typeof import('./Submitter.role')

const member = (firstCreationStatus: FirstCreationStatus | null = null) =>
  ({ id: 42, firstCreationStatus }) as DbFullUser

beforeAll(async () => {
  submitter = await import('./Submitter.role')
})

beforeEach(() => {
  jest.resetAllMocks()
  mockDatabase.dbCountUserTypedContributionsByUserId.mockResolvedValue(0)
})

describe('checkEligibility', () => {
  it('lets a member start who never created', async () => {
    expect(await submitter.checkEligibility(member())).toEqual({ success: true })
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).not.toHaveBeenCalled()
  })

  it('writes down that a member has created, on the row and on the object', async () => {
    mockDatabase.dbCountUserTypedContributionsByUserId.mockResolvedValue(1)
    const user = member()

    expect(await submitter.checkEligibility(user)).toMatchObject({
      success: false,
      error: { reason: 'HAS_MANUAL_CONTRIBUTION' },
    })
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).toHaveBeenCalledWith(
      42,
      null,
      'HAS_CREATED',
    )
    expect(user.firstCreationStatus).toBe('HAS_CREATED')
  })

  it.each([FirstCreationStatus.FORCED, FirstCreationStatus.FORCED_UNBOOKED])(
    'lets a member start whose window the function test opened: %s',
    async (status) => {
      expect(await submitter.checkEligibility(member(status))).toEqual({ success: true })
    },
  )

  it.each([
    [FirstCreationStatus.HAS_CREATED, 'HAS_MANUAL_CONTRIBUTION'],
    [FirstCreationStatus.SUBMITTED, 'ALREADY_STARTED'],
    [FirstCreationStatus.IN_REVIEW, 'ALREADY_STARTED'],
    [FirstCreationStatus.DONE, 'ALREADY_STARTED'],
    [FirstCreationStatus.DONE_UNBOOKED, 'ALREADY_STARTED'],
  ])('refuses %s with %s, without counting', async (status, reason) => {
    expect(await submitter.checkEligibility(member(status))).toMatchObject({
      success: false,
      error: { reason },
    })
    expect(mockDatabase.dbCountUserTypedContributionsByUserId).not.toHaveBeenCalled()
  })
})

describe('prepareEntries', () => {
  const written = { catalogKey: 'helpedAtHome', text: 'Ich habe zu Hause mitgeholfen' }

  it('makes each entry a sentence with its share, the remainder on the first', () => {
    const prepared = submitter.prepareEntries([written, { catalogKey: 'retiree' }, written], 'de')

    expect(prepared).toEqual({
      success: true,
      value: [
        { memo: written.text, check: null, amount: GradidoUnit.fromString('33.34') },
        {
          memo: 'firstCreation.checks.retiree',
          check: 'retiree',
          amount: GradidoUnit.fromString('33.33'),
        },
        { memo: written.text, check: null, amount: GradidoUnit.fromString('33.33') },
      ],
    })
  })

  it.each([
    ['NO_ENTRIES', []],
    ['TOO_MANY', Array.from({ length: 11 }, () => written)],
    ['DUPLICATE_CHECK', [{ catalogKey: 'retiree' }, { catalogKey: 'retiree' }]],
    [
      'FIRST_CREATION_ENTRY_INVALID at 1: UNKNOWN_KEY',
      [written, { catalogKey: 'somethingElse', text: 'x' }],
    ],
  ])('refuses with %s', (detail, drafts) => {
    const prepared = submitter.prepareEntries(drafts, 'de')

    expect(!prepared.success && prepared.error.message).toBe(
      `FIRST_CREATION_ENTRIES_INVALID: ${detail}`,
    )
  })
})

describe('the quota of the month', () => {
  const sums = (current: number) => [1000, 1000, current].map((gdd) => GradidoUnit.fromNumber(gdd))

  it('asks for the whole bundle at once', async () => {
    mockOpenCreationSums.mockResolvedValue(sums(100))

    expect(await submitter.checkQuota(42, 0)).toEqual({ success: true })
    expect(mockValidateContribution).toHaveBeenCalledWith(
      sums(100),
      GradidoUnit.fromNumber(100),
      expect.any(Date),
      0,
    )
  })

  it('refuses where the bundle does not fit', async () => {
    mockValidateContribution.mockImplementation(() => {
      throw new Error('exceeds the amount still available')
    })

    const quota = await submitter.checkQuota(42, 0)

    expect(!quota.success && quota.error.message).toBe('FIRST_CREATION_QUOTA_EXCEEDED')
  })

  it.each([
    [1000, 10],
    [199, 1],
    [99, 0],
    [0, 0],
    [-50, 0],
  ])('with %d free the current month has room for %d runs', async (free, runs) => {
    mockOpenCreationSums.mockResolvedValue(sums(free))

    expect(await submitter.countRemainingTestRuns(42, 0)).toBe(runs)
  })
})

describe('fileContributions', () => {
  const entry = (memo: string) => ({ memo, amount: GradidoUnit.fromNumber(50), check: null })

  it('files one marked contribution per entry', async () => {
    mockCreateUserContribution.mockResolvedValueOnce({ id: 101 }).mockResolvedValueOnce({ id: 102 })
    const filed: { id: number }[] = []

    await submitter.fileContributions(member(), [entry('eins'), entry('zwei')], -60, filed)

    expect(filed).toEqual([{ id: 101 }, { id: 102 }])
    expect(mockCreateUserContribution).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ id: 42 }),
      {
        amount: GradidoUnit.fromNumber(50),
        memo: 'eins',
        contributionDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        creationGroupIds: [],
      },
      -60,
      true,
    )
  })

  it('leaves the caller the entries filed before one fails', async () => {
    mockCreateUserContribution
      .mockResolvedValueOnce({ id: 101 })
      .mockRejectedValueOnce(new Error('database hiccup'))
    const filed: { id: number }[] = []

    await expect(
      submitter.fileContributions(member(), [entry('eins'), entry('zwei')], 0, filed),
    ).rejects.toThrow('database hiccup')
    expect(filed).toEqual([{ id: 101 }])
  })
})
