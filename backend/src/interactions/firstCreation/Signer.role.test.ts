// AI-GENERATED — not an architecture reference
// Unit test: who may sign, and what the signer's two actions hand on.
import { ContributionMessageType } from '@enum/ContributionMessageType'
import type { DbFullUser } from 'database'
import { ContributionMessageArgs } from '@/graphql/arg/ContributionMessageArgs'
import type { Signer } from './Signer.role'

const mockDatabase = {
  RoleNames: { ADMIN: 'ADMIN', MODERATOR: 'MODERATOR', MODERATOR_AI: 'MODERATOR_AI' },
  dbFindFullUserById: jest.fn(),
  dbGetFirstCreationSignerUserId: jest.fn(),
}
const mockDescribeModeratorCreationGroups = jest.fn()
const mockAddModeratorMessageAs = jest.fn()
const mockConfirmContributionAs = jest.fn()

jest.mock('database', () => mockDatabase)
jest.mock('@/auth/ROLES', () => ({ roleByName: (name: string) => ({ id: name }) }))
jest.mock('@/graphql/resolver/util/moderatorCreationGroupScope', () => ({
  describeModeratorCreationGroups: mockDescribeModeratorCreationGroups,
}))
jest.mock('@/graphql/resolver/util/addModeratorMessageAs', () => ({
  addModeratorMessageAs: mockAddModeratorMessageAs,
}))
jest.mock('@/graphql/resolver/util/confirmContributionAs', () => ({
  confirmContributionAs: mockConfirmContributionAs,
}))

let signerRole: typeof import('./Signer.role')

const account = (role: string | null, deletedAt: Date | null = null) =>
  ({ id: 7, deletedAt, role: role && { role } }) as unknown as DbFullUser

beforeAll(async () => {
  signerRole = await import('./Signer.role')
})

beforeEach(() => {
  jest.resetAllMocks()
  mockDescribeModeratorCreationGroups.mockReturnValue({
    seesAllCreationGroups: true,
    seesUntagged: true,
  })
})

describe('checkSignerAccount', () => {
  it.each(['ADMIN', 'MODERATOR', 'MODERATOR_AI'])('lets %s without a group scope sign', (role) => {
    const user = account(role)

    expect(signerRole.checkSignerAccount(user)).toEqual({
      success: true,
      value: { user, role: { id: role } },
    })
  })

  it.each([
    ['DELETED', account('ADMIN', new Date())],
    ['NOT_MODERATION', account(null)],
    ['NOT_MODERATION', account('DLT_CONNECTOR')],
  ])('refuses with %s and names the account', (reason, user) => {
    expect(signerRole.checkSignerAccount(user)).toMatchObject({
      success: false,
      error: { reason, user },
    })
  })

  it.each([
    { seesAllCreationGroups: false, seesUntagged: true },
    { seesAllCreationGroups: true, seesUntagged: false },
  ])('refuses a moderator with the group scope %j', (scope) => {
    mockDescribeModeratorCreationGroups.mockReturnValue(scope)

    expect(signerRole.checkSignerAccount(account('MODERATOR'))).toMatchObject({
      success: false,
      error: { reason: 'SCOPED' },
    })
  })
})

describe('loadSignerFor', () => {
  it('finds the configured account, a deleted one included', async () => {
    mockDatabase.dbGetFirstCreationSignerUserId.mockResolvedValue(7)
    mockDatabase.dbFindFullUserById.mockResolvedValue(account('ADMIN'))

    expect((await signerRole.loadSignerFor(42)).success).toBe(true)
    expect(mockDatabase.dbFindFullUserById).toHaveBeenCalledWith(7, true)
  })

  it.each([
    ['NOT_CONFIGURED', null],
    ['IS_MEMBER', 42],
    ['NOT_FOUND', 7],
  ])('refuses with %s', async (reason, signerUserId) => {
    mockDatabase.dbGetFirstCreationSignerUserId.mockResolvedValue(signerUserId)
    mockDatabase.dbFindFullUserById.mockResolvedValue(null)

    expect(await signerRole.loadSignerFor(42)).toMatchObject({ success: false, error: { reason } })
  })
})

describe('the actions in the name of the signer', () => {
  const signer = { user: account('ADMIN'), role: { id: 'ADMIN' } } as unknown as Signer

  it('comments with real message arguments, which the message path tells by their class', async () => {
    await signerRole.signerComments(
      signer,
      101,
      'Danke',
      ContributionMessageType.DIALOG,
      -60,
      false,
      'claude-test',
    )

    expect(mockAddModeratorMessageAs).toHaveBeenCalledWith(
      expect.any(ContributionMessageArgs),
      signer.user,
      signer.role,
      -60,
      { answerable: false },
    )
    expect(mockAddModeratorMessageAs.mock.calls[0][0]).toMatchObject({
      contributionId: 101,
      message: 'Danke',
      messageType: 'DIALOG',
      aiModel: 'claude-test',
    })
  })

  it('confirms as the signer', async () => {
    await signerRole.signerConfirms(signer, 101, -60)

    expect(mockConfirmContributionAs).toHaveBeenCalledWith(101, signer.user, -60)
  })
})
