// AI-GENERATED — not an architecture reference
// Unit tests: the process of the first creation -- what it refuses, which outcome it reaches, what
// it writes on the way there, and how it heals a process that died. Everything the context calls is
// replaced; a few runs through Apollo against the database are in
// FirstCreationResolver.database.test.ts.
import type { DbFullUser } from 'database'
import type { FirstCreationStatus } from 'shared'

const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}
// The member's lock: free, unless a test says otherwise.
const mockTryAcquire = jest.fn()
const mockRelease = jest.fn()
class mockMutex {
  tryAcquire = mockTryAcquire
  release = mockRelease
}
const mockDatabase = {
  AppDatabase: { getInstance: () => ({ getRedisClient: () => ({}) }) },
  EventType: {
    FIRST_CREATION_DONE: 'FIRST_CREATION_DONE',
    FIRST_CREATION_REVIEW: 'FIRST_CREATION_REVIEW',
    FIRST_CREATION_SKIP: 'FIRST_CREATION_SKIP',
    FIRST_CREATION_TEST: 'FIRST_CREATION_TEST',
    FIRST_CREATION_UNBOOKED: 'FIRST_CREATION_UNBOOKED',
  },
  dbFindLatestEventForAffectedUser: jest.fn(),
  dbFindReferrerAlias: jest.fn(),
  dbGetFirstCreationSignerUserId: jest.fn(),
  dbInsertEvent: jest.fn(),
  dbSelectFirstCreationEntriesByUserId: jest.fn(),
  dbSelectFirstCreationMessage: jest.fn(),
  dbUnmarkFirstCreationContributions: jest.fn(),
  dbUpdateUserFirstCreationStatus: jest.fn(),
}
const mockSigner = {
  loadSignerFor: jest.fn(),
  signerComments: jest.fn(),
  signerConfirms: jest.fn(),
}
const mockSubmitter = {
  checkEligibility: jest.fn(),
  checkQuota: jest.fn(),
  countRemainingTestRuns: jest.fn(),
  fileContributions: jest.fn(),
  prepareEntries: jest.fn(),
}
const mockLogic = {
  composeFirstCreationCheckConflictNote: jest.fn(),
  composeFirstCreationInternalNote: jest.fn(),
  composeFirstCreationMessage: jest.fn(),
  composeFirstCreationReviewMessage: jest.fn(),
  conflictingChecks: jest.fn(),
  hasFirstCreationCatalog: jest.fn(),
}
const mockConfig = { FUNCTION_TESTS_ENABLED: false, CREA_STUB: false }
const mockHasRight = jest.fn()
const mockGetInstance = jest.fn()
const mockFirstCreationLines = jest.fn()
const mockBuildStubFirstCreationLines = jest.fn()

jest.mock('log4js', () => ({ getLogger: () => mockLogger }))
jest.mock('redis-semaphore', () => ({ Mutex: mockMutex }))
jest.mock('database', () => mockDatabase)
jest.mock('@/config', () => ({ CONFIG: mockConfig }))
jest.mock('@/auth/ROLES', () => ({ roleByName: () => ({ hasRight: mockHasRight }) }))
jest.mock('@/apis/anthropic/AnthropicClient', () => ({
  AnthropicClient: { getInstance: mockGetInstance },
}))
jest.mock('@/apis/anthropic/crea/stub', () => ({
  buildStubFirstCreationLines: mockBuildStubFirstCreationLines,
}))
jest.mock('@/data/FirstCreation.logic', () => mockLogic)
jest.mock('./Signer.role', () => mockSigner)
jest.mock('./Submitter.role', () => mockSubmitter)

type FirstCreationContextModule = typeof import('./FirstCreation.context')
let readFirstCreationStatus: FirstCreationContextModule['readFirstCreationStatus']
let skipFirstCreation: FirstCreationContextModule['skipFirstCreation']
let startFirstCreationTest: FirstCreationContextModule['startFirstCreationTest']
let submitFirstCreation: FirstCreationContextModule['submitFirstCreation']

beforeAll(async () => {
  ;({ readFirstCreationStatus, skipFirstCreation, startFirstCreationTest, submitFirstCreation } =
    await import('./FirstCreation.context'))
})

const SIGNER_ID = 7
const STALE = new Date(Date.now() - 6 * 60 * 1000)
// The member, as the request loaded them; where a test says nothing, a process left in SUBMITTED.
const member = (values: Partial<DbFullUser> = {}) =>
  ({
    id: 42,
    firstName: 'Ira',
    language: 'de',
    creationAllowed: true,
    role: null,
    firstCreationStatus: 'SUBMITTED',
    ...values,
  }) as unknown as DbFullUser
// Confirmed one after the other, a minute apart: the last one is the moment the bundle was done.
const confirmedAt = (id: number) => new Date(STALE.getTime() - (103 - id) * 60 * 1000)
const confirmed = (id: number) => ({
  id,
  memo: `Eintrag ${id}`,
  confirmedAt: confirmedAt(id),
  deletedAt: null,
  status: 'CONFIRMED',
})
const open = (id: number) => ({ ...confirmed(id), confirmedAt: null, status: 'PENDING' })
const SIGNER = { user: { id: SIGNER_ID } }
const eventTypes = () => mockDatabase.dbInsertEvent.mock.calls.map(([event]) => event.type)
/** What the signer wrote: on which contribution, what, and as which kind of message. */
const comments = () =>
  mockSigner.signerComments.mock.calls.map(([, id, message, type]) => [id, message, type])

// reset, not only clear: a `mock…Once` a test left unused must not answer in the next one
beforeEach(() => {
  jest.resetAllMocks()
  mockConfig.FUNCTION_TESTS_ENABLED = false
  mockConfig.CREA_STUB = false
  // Nobody may run function tests, unless a test says otherwise.
  mockHasRight.mockReturnValue(false)
  mockLogic.hasFirstCreationCatalog.mockReturnValue(true)
  mockLogic.conflictingChecks.mockReturnValue([])
  mockLogic.composeFirstCreationMessage.mockReturnValue('THANKS')
  mockLogic.composeFirstCreationReviewMessage.mockReturnValue('REVIEW')
  mockLogic.composeFirstCreationInternalNote.mockImplementation((reason) => `SUSPICION ${reason}`)
  mockLogic.composeFirstCreationCheckConflictNote.mockReturnValue('CONFLICT')
  mockTryAcquire.mockResolvedValue(true)
  mockRelease.mockResolvedValue(undefined)
  // The member's bundle: three contributions, all confirmed by the signer before the process
  // died -- in another order than confirmed, so that "the last" has to be found.
  mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue(
    [103, 101, 102].map(confirmed),
  )
  mockDatabase.dbUpdateUserFirstCreationStatus.mockResolvedValue({ success: true })
  mockDatabase.dbInsertEvent.mockResolvedValue(undefined)
  mockDatabase.dbFindLatestEventForAffectedUser.mockResolvedValue(null)
  mockDatabase.dbFindReferrerAlias.mockResolvedValue(null)
  mockDatabase.dbSelectFirstCreationMessage.mockResolvedValue('Liebe Ira, willkommen!')
  mockSigner.loadSignerFor.mockResolvedValue({ success: true, value: SIGNER })
  mockSubmitter.checkEligibility.mockResolvedValue({ success: false })
})

describe('healing a first creation whose bundle was booked', () => {
  it('moves the member to DONE and writes the outcome event the process would have written', async () => {
    const view = await readFirstCreationStatus(member(), 0)

    expect(view.state).toBe('DONE')
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).toHaveBeenCalledWith(
      42,
      'SUBMITTED',
      'DONE',
    )
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledTimes(1)
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith({
      type: 'FIRST_CREATION_DONE',
      affectedUserId: 42,
      actingUserId: SIGNER_ID,
      involvedContributionId: 103,
      // When the bundle was done -- its last confirmation -- not when the status read found it.
      createdAt: confirmedAt(103),
    })
    // The view of a thanked process: the message off the thread, the recipient to thank.
    expect(view.message).toBe('Liebe Ira, willkommen!')
    expect(mockDatabase.dbFindReferrerAlias).toHaveBeenCalledWith(42)
  })

  it('keeps the healed state when the event cannot be written', async () => {
    mockDatabase.dbInsertEvent.mockRejectedValue(new Error('events table away'))

    expect((await readFirstCreationStatus(member(), 0)).state).toBe('DONE')
  })

  it('writes no event without a signer to name, and heals all the same', async () => {
    mockSigner.loadSignerFor.mockResolvedValue({
      success: false,
      error: new Error('NOT_CONFIGURED'),
    })

    expect((await readFirstCreationStatus(member(), 0)).state).toBe('DONE')
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })

  it('writes no event when somebody else moved the state first', async () => {
    mockDatabase.dbUpdateUserFirstCreationStatus.mockResolvedValue({ success: false })

    expect((await readFirstCreationStatus(member(), 0)).state).toBe('SUBMITTED')
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })

  it('leaves a process alone while somebody holds the lock', async () => {
    mockTryAcquire.mockResolvedValue(false)

    const view = await readFirstCreationStatus(member(), 0)

    expect(view.state).toBe('SUBMITTED')
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).not.toHaveBeenCalled()
    // Nothing settled yet: no message, nobody to thank.
    expect(view.message).toBeNull()
    expect(mockDatabase.dbFindReferrerAlias).not.toHaveBeenCalled()
  })
})

describe('healing a first creation whose bundle is still open', () => {
  it('hands it to a human, with the note on the first contribution that is open', async () => {
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([confirmed(101), open(102)])

    const view = await readFirstCreationStatus(member(), 0)

    expect(view).toMatchObject({ state: 'IN_REVIEW', message: 'REVIEW' })
    expect(comments()).toEqual([[102, 'REVIEW', 'DIALOG']])
    expect(eventTypes()).toEqual(['FIRST_CREATION_REVIEW'])
    expect(mockRelease).toHaveBeenCalledTimes(1)
  })

  it('moves to IN_REVIEW without a note where nobody signs', async () => {
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([open(101)])
    mockSigner.loadSignerFor.mockResolvedValue({ success: false, error: new Error('NOT_FOUND') })

    expect((await readFirstCreationStatus(member(), 0)).state).toBe('IN_REVIEW')
    expect(mockSigner.signerComments).not.toHaveBeenCalled()
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })
})

describe('the status', () => {
  it('opens the window of a member who has not started', async () => {
    mockSubmitter.checkEligibility.mockResolvedValue({ success: true })

    expect(await readFirstCreationStatus(member({ firstCreationStatus: null }), 0)).toEqual({
      state: 'NONE',
      eligible: true,
      message: null,
      entries: [],
      skippedBefore: false,
      referrerAlias: null,
      functionTestsEnabled: false,
      testRunsLeft: null,
      isFirstCreationSigner: null,
    })
  })

  it.each<[string, () => unknown, Partial<DbFullUser>]>([
    ['a project account', () => undefined, { creationAllowed: false }],
    [
      'a language without the catalog',
      () => mockLogic.hasFirstCreationCatalog.mockReturnValue(false),
      {},
    ],
    [
      'no signer',
      () => mockSigner.loadSignerFor.mockResolvedValue({ success: false, error: new Error() }),
      {},
    ],
  ])('keeps the window shut for %s', async (_, arrange, values) => {
    mockSubmitter.checkEligibility.mockResolvedValue({ success: true })
    arrange()

    const view = await readFirstCreationStatus(member({ firstCreationStatus: null, ...values }), 0)

    expect(view.eligible).toBe(false)
  })

  it.each(['FORCED', 'FORCED_UNBOOKED', 'HAS_CREATED'] as FirstCreationStatus[])(
    'shows no bundle in %s',
    async (firstCreationStatus) => {
      const view = await readFirstCreationStatus(member({ firstCreationStatus }), 0)

      expect(view).toMatchObject({ state: firstCreationStatus, entries: [], message: null })
    },
  )

  it('tells each entry as its contribution stands, and a skip before', async () => {
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([
      confirmed(101),
      open(102),
      { ...open(103), deletedAt: new Date() },
    ])
    mockDatabase.dbFindLatestEventForAffectedUser.mockResolvedValue(new Date())

    const view = await readFirstCreationStatus(
      member({ firstCreationStatus: 'IN_REVIEW' as FirstCreationStatus }),
      0,
    )

    expect(view.entries).toEqual([
      { memo: 'Eintrag 101', confirmed: true, status: 'CONFIRMED' },
      { memo: 'Eintrag 102', confirmed: false, status: 'PENDING' },
      { memo: 'Eintrag 103', confirmed: false, status: 'DELETED' },
    ])
    expect(view.skippedBefore).toBe(true)
  })

  it('tells who may run function tests how many are left, and whether they sign', async () => {
    mockConfig.FUNCTION_TESTS_ENABLED = true
    mockHasRight.mockReturnValue(true)
    mockSubmitter.countRemainingTestRuns.mockResolvedValue(5)
    mockDatabase.dbGetFirstCreationSignerUserId.mockResolvedValue(42)

    expect(await readFirstCreationStatus(member({ firstCreationStatus: null }), 0)).toMatchObject({
      functionTestsEnabled: true,
      testRunsLeft: 5,
      isFirstCreationSigner: true,
    })
  })

  it.each([
    [true, false],
    [false, true],
  ])('counts nothing with function tests enabled: %s and the right: %s', async (enabled, right) => {
    mockConfig.FUNCTION_TESTS_ENABLED = enabled
    mockHasRight.mockReturnValue(right)

    expect(await readFirstCreationStatus(member({ firstCreationStatus: null }), 0)).toMatchObject({
      functionTestsEnabled: enabled,
      testRunsLeft: null,
      isFirstCreationSigner: null,
    })
    expect(mockSubmitter.countRemainingTestRuns).not.toHaveBeenCalled()
  })
})

describe('skipping', () => {
  it('is an event where the window was open', async () => {
    mockSubmitter.checkEligibility.mockResolvedValue({ success: true })

    await skipFirstCreation(member({ firstCreationStatus: null }))

    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith({
      type: 'FIRST_CREATION_SKIP',
      affectedUserId: 42,
      actingUserId: 42,
    })
  })

  it('is nothing where it was not', async () => {
    await skipFirstCreation(member())

    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })
})

describe('submitting', () => {
  const DRAFTS = [{ catalogKey: 'helpedAtHome', text: 'Ich habe geholfen' }]
  const written = { memo: 'Ich habe geholfen', check: null }
  const ticked = { memo: 'Ich bin Rentnerin / Rentner.', check: 'retiree' }
  const submit = (user = member({ firstCreationStatus: null })) =>
    submitFirstCreation(user, DRAFTS, -60)
  const stateAfterSubmit = async (user?: DbFullUser) => {
    const result = await submit(user)
    return result.success && result.value.state
  }
  const answer = (suspicious = false, reason = '') => ({
    success: true,
    value: { answer: { lines: ['für die Hilfe'], suspicious, reason }, model: 'claude-test' },
  })

  beforeEach(() => {
    mockSubmitter.checkEligibility.mockResolvedValueOnce({ success: true })
    mockSubmitter.prepareEntries.mockReturnValue({ success: true, value: [written, ticked] })
    mockSubmitter.checkQuota.mockResolvedValue({ success: true })
    mockSubmitter.fileContributions.mockImplementation(async (_user, _entries, _offset, filed) => {
      filed.push({ id: 101 }, { id: 102 })
    })
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([open(101), open(102)])
    mockGetInstance.mockReturnValue({ firstCreationLines: mockFirstCreationLines })
    mockFirstCreationLines.mockResolvedValue(answer())
  })

  it('claims, files, asks the model, thanks, confirms and is DONE', async () => {
    expect(await stateAfterSubmit()).toBe('DONE')

    expect(mockDatabase.dbUpdateUserFirstCreationStatus.mock.calls).toEqual([
      [42, null, 'SUBMITTED'],
      [42, 'SUBMITTED', 'DONE'],
    ])
    expect(mockDatabase.dbUpdateUserFirstCreationStatus.mock.invocationCallOrder[0]).toBeLessThan(
      mockSubmitter.fileContributions.mock.invocationCallOrder[0],
    )
    // only what the member wrote, and nothing about the member
    expect(mockFirstCreationLines.mock.calls).toEqual([[[written], 'de']])
    expect(mockLogic.composeFirstCreationMessage).toHaveBeenCalledWith({
      firstName: 'Ira',
      language: 'de',
      lines: ['für die Hilfe'],
      checks: ['retiree'],
    })
    // not answerable: the contribution is confirmed by the time the member reads the mail
    expect(mockSigner.signerComments.mock.calls).toEqual([
      [SIGNER, 101, 'THANKS', 'DIALOG', -60, false, 'claude-test'],
    ])
    expect(mockSigner.signerConfirms.mock.calls).toEqual([
      [SIGNER, 101, -60],
      [SIGNER, 102, -60],
    ])
    // a confirmed contribution takes no message any more
    expect(mockSigner.signerComments.mock.invocationCallOrder[0]).toBeLessThan(
      mockSigner.signerConfirms.mock.invocationCallOrder[0],
    )
    expect(mockDatabase.dbInsertEvent.mock.calls).toEqual([
      [
        {
          type: 'FIRST_CREATION_DONE',
          affectedUserId: 42,
          actingUserId: SIGNER_ID,
          involvedContributionId: 101,
        },
      ],
    ])
    expect(mockRelease).toHaveBeenCalledTimes(1)
  })

  it('books nothing in the mode without booking, and lets the member answer', async () => {
    const user = member({ firstCreationStatus: 'FORCED_UNBOOKED' as FirstCreationStatus })

    expect(await stateAfterSubmit(user)).toBe('DONE_UNBOOKED')
    expect(mockSigner.signerConfirms).not.toHaveBeenCalled()
    expect(mockSigner.signerComments.mock.calls[0][5]).toBe(true)
    expect(eventTypes()).toEqual(['FIRST_CREATION_UNBOOKED'])
  })

  it('does not ask the model about ticks alone', async () => {
    mockSubmitter.prepareEntries.mockReturnValue({ success: true, value: [ticked] })

    expect(await stateAfterSubmit()).toBe('DONE')
    expect(mockFirstCreationLines).not.toHaveBeenCalled()
    expect(mockSigner.signerComments.mock.calls[0][6]).toBeNull()
  })

  it('takes the lines of the stub where there is no model but the stub is on', async () => {
    mockGetInstance.mockReturnValue(null)
    mockConfig.CREA_STUB = true
    mockBuildStubFirstCreationLines.mockReturnValue({ lines: ['x'], suspicious: false, reason: '' })

    expect(await stateAfterSubmit()).toBe('DONE')
    expect(mockSigner.signerComments.mock.calls[0][6]).toBe('stub')
  })

  it('hands a suspicion to a human, with the reason as the words of the model', async () => {
    mockFirstCreationLines.mockResolvedValue(answer(true, 'Gewalt'))

    expect(await stateAfterSubmit()).toBe('IN_REVIEW')
    expect(mockSigner.signerComments.mock.calls).toEqual([
      [SIGNER, 101, 'REVIEW', 'DIALOG', -60],
      [SIGNER, 101, 'SUSPICION Gewalt', 'MODERATOR', -60, true, 'claude-test'],
    ])
    expect(mockSigner.signerConfirms).not.toHaveBeenCalled()
    expect(eventTypes()).toEqual(['FIRST_CREATION_REVIEW'])
  })

  it('hands ticks that exclude each other to a human, without asking the model', async () => {
    mockLogic.conflictingChecks.mockReturnValue(['retiree', 'child'])

    expect(await stateAfterSubmit()).toBe('IN_REVIEW')
    expect(mockFirstCreationLines).not.toHaveBeenCalled()
    expect(comments()).toEqual([
      [101, 'REVIEW', 'DIALOG'],
      [101, 'CONFLICT', 'MODERATOR'],
    ])
    // a rule stopped it: the note carries no words of a model
    expect(mockSigner.signerComments.mock.calls[1][6]).toBeNull()
  })

  it.each<[string, () => unknown]>([
    [
      'takes too long',
      () =>
        mockFirstCreationLines.mockResolvedValue({
          success: false,
          error: { reason: 'MODEL_TIMEOUT', message: '' },
        }),
    ],
    [
      'answers with an error',
      () =>
        mockFirstCreationLines.mockResolvedValue({
          success: false,
          error: { reason: 'MODEL_ERROR', message: '' },
        }),
    ],
    ['throws', () => mockFirstCreationLines.mockRejectedValue(new Error('settings unreachable'))],
    ['is not configured', () => mockGetInstance.mockReturnValue(null)],
  ])(
    'hands the bundle to a human, without an internal note, where the model %s',
    async (_, arrange) => {
      arrange()

      expect(await stateAfterSubmit()).toBe('IN_REVIEW')
      expect(comments()).toEqual([[101, 'REVIEW', 'DIALOG']])
      expect(mockSigner.signerConfirms).not.toHaveBeenCalled()
    },
  )

  it('hands over what was filed where an entry fails', async () => {
    mockSubmitter.fileContributions.mockRejectedValue(new Error('database hiccup'))
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([open(101)])

    expect(await stateAfterSubmit()).toBe('IN_REVIEW')
    expect(mockFirstCreationLines).not.toHaveBeenCalled()
    expect(comments()).toEqual([[101, 'REVIEW', 'DIALOG']])
  })

  it('puts the note on the first contribution still open where a confirmation fails', async () => {
    mockSigner.signerConfirms.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
    mockDatabase.dbSelectFirstCreationEntriesByUserId.mockResolvedValue([confirmed(101), open(102)])

    expect(await stateAfterSubmit()).toBe('IN_REVIEW')
    expect(comments()).toEqual([
      [101, 'THANKS', 'DIALOG'],
      [102, 'REVIEW', 'DIALOG'],
    ])
    expect(eventTypes()).toEqual(['FIRST_CREATION_REVIEW'])
  })

  it('stays DONE where only the event fails', async () => {
    mockDatabase.dbInsertEvent.mockRejectedValue(new Error('event store down'))

    expect(await stateAfterSubmit()).toBe('DONE')
    expect(comments()).toEqual([[101, 'THANKS', 'DIALOG']])
  })

  it('writes the notes of a review once where its event fails', async () => {
    mockFirstCreationLines.mockResolvedValue(answer(true, 'Gewalt'))
    mockDatabase.dbInsertEvent.mockRejectedValue(new Error('event store down'))

    expect(await stateAfterSubmit()).toBe('IN_REVIEW')
    expect(mockSigner.signerComments).toHaveBeenCalledTimes(2)
  })

  it('refuses while another process of the member runs', async () => {
    mockTryAcquire.mockResolvedValue(false)

    expect(await submit()).toMatchObject({
      success: false,
      error: { message: 'FIRST_CREATION_ALREADY_RUNNING' },
    })
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).not.toHaveBeenCalled()
    expect(mockRelease).not.toHaveBeenCalled()
  })

  it('files nothing where another process claimed the state first', async () => {
    mockDatabase.dbUpdateUserFirstCreationStatus.mockResolvedValue({ success: false })

    expect(await submit()).toMatchObject({
      success: false,
      error: { message: 'FIRST_CREATION_ALREADY_RUNNING' },
    })
    expect(mockSubmitter.fileContributions).not.toHaveBeenCalled()
  })

  const refused = (message: string) => ({ success: false, error: new Error(message) })
  it.each<[string, () => unknown, Partial<DbFullUser>]>([
    ['FIRST_CREATION_NOT_ELIGIBLE: PROJECT_ACCOUNT', () => undefined, { creationAllowed: false }],
    [
      'FIRST_CREATION_NOT_ELIGIBLE: NO_SIGNER',
      () => mockSigner.loadSignerFor.mockResolvedValue(refused('NOT_CONFIGURED')),
      {},
    ],
    [
      'FIRST_CREATION_NOT_ELIGIBLE: NO_CATALOG',
      () => mockLogic.hasFirstCreationCatalog.mockReturnValue(false),
      {},
    ],
    [
      'not eligible',
      () => mockSubmitter.checkEligibility.mockReset().mockResolvedValue(refused('not eligible')),
      {},
    ],
    [
      'entries invalid',
      () => mockSubmitter.prepareEntries.mockReturnValue(refused('entries invalid')),
      {},
    ],
    [
      'quota exceeded',
      () => mockSubmitter.checkQuota.mockResolvedValue(refused('quota exceeded')),
      {},
    ],
  ])('refuses before anything is written: %s', async (message, arrange, values) => {
    arrange()

    const result = await submit(member({ firstCreationStatus: null, ...values }))

    expect(!result.success && result.error.message).toBe(message)
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).not.toHaveBeenCalled()
    expect(mockSubmitter.fileContributions).not.toHaveBeenCalled()
    expect(mockRelease).toHaveBeenCalledTimes(1)
  })
})

describe('starting the function test', () => {
  const settled = (values: Partial<DbFullUser> = {}) =>
    member({ firstCreationStatus: 'DONE' as FirstCreationStatus, ...values })

  beforeEach(() => {
    mockConfig.FUNCTION_TESTS_ENABLED = true
    mockSubmitter.checkQuota.mockResolvedValue({ success: true })
  })

  it.each([
    [true, 'FORCED'],
    [false, 'FORCED_UNBOOKED'],
  ])('reopens the window, with booking: %s', async (withBooking, state) => {
    const user = settled()

    expect(await startFirstCreationTest(user, withBooking, 0)).toEqual({ success: true })
    expect(mockDatabase.dbUpdateUserFirstCreationStatus).toHaveBeenCalledWith(42, 'DONE', state)
    expect(user.firstCreationStatus).toBe(state)
    expect(mockDatabase.dbUnmarkFirstCreationContributions).toHaveBeenCalledWith(42)
    expect(eventTypes()).toEqual(['FIRST_CREATION_TEST'])
    expect(mockRelease).toHaveBeenCalledTimes(1)
  })

  it('has started where only its event fails', async () => {
    mockDatabase.dbInsertEvent.mockRejectedValue(new Error('event store down'))

    expect(await startFirstCreationTest(settled(), true, 0)).toEqual({ success: true })
  })

  it.each<[string, () => unknown, Partial<DbFullUser>]>([
    [
      'DISABLED',
      () => {
        mockConfig.FUNCTION_TESTS_ENABLED = false
      },
      {},
    ],
    ['PROJECT_ACCOUNT', () => undefined, { creationAllowed: false }],
    [
      'IS_SIGNER',
      () =>
        mockSigner.loadSignerFor.mockResolvedValue({
          success: false,
          error: { reason: 'IS_MEMBER' },
        }),
      {},
    ],
    [
      'NO_SIGNER',
      () =>
        mockSigner.loadSignerFor.mockResolvedValue({
          success: false,
          error: { reason: 'NOT_CONFIGURED' },
        }),
      {},
    ],
    ['NO_QUOTA', () => mockSubmitter.checkQuota.mockResolvedValue({ success: false }), {}],
    ['RUNNING', () => mockTryAcquire.mockResolvedValue(false), {}],
    ['RUNNING', () => undefined, { firstCreationStatus: 'SUBMITTED' as FirstCreationStatus }],
    [
      'RUNNING',
      () => mockDatabase.dbUpdateUserFirstCreationStatus.mockResolvedValue({ success: false }),
      {},
    ],
  ])('refuses with %s', async (reason, arrange, values) => {
    arrange()

    expect(await startFirstCreationTest(settled(values), true, 0)).toMatchObject({
      success: false,
      error: { reason },
    })
    expect(mockDatabase.dbUnmarkFirstCreationContributions).not.toHaveBeenCalled()
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })
})
