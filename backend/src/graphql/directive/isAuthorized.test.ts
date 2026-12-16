// AI-GENERATED — not an architecture reference
// Unit test: what the auth checker lets through on the device's long-lived sign-in ("Angemeldet
// bleiben") and on a session of the usual kind. The lookup of the sign-in runs against the
// database in database/src/queries/liteSessions.test.ts.
//
// Written to run under jest and `bun test --isolate` alike, as AGENTS.md asks and
// dht-node/src/dht_node/validateCommunity.test.ts shows: the fakes are declared before
// `jest.mock`, each factory hands out its own fakes, and the module under test is imported in
// `beforeAll`.
import { AuthError, AuthErrorType, Uuid } from 'shared'
import type { AuthCheckerFn } from 'type-graphql'
import type { Context } from '@/server/context'

const mockFindUser = jest.fn()
const mockFindLiteSession = jest.fn()
const mockTouchLiteSession = jest.fn()
const mockVerifyOrRenew = jest.fn()

// the role names as well: ROLES reads them (through @enum/RoleNames) to hand out the rights
jest.mock('database', () => ({
  usersRepro: () => ({ findFullUserByGradidoId: mockFindUser }),
  // the member the fake hands out is already in the entity's shape
  fullUserToTypeOrmUser: (user: unknown) => user,
  dbFindLiteSession: mockFindLiteSession,
  dbTouchLiteSession: mockTouchLiteSession,
  RoleNames: {
    UNAUTHORIZED: 'UNAUTHORIZED',
    USER: 'USER',
    MODERATOR: 'MODERATOR',
    MODERATOR_AI: 'MODERATOR_AI',
    ADMIN: 'ADMIN',
    DLT_CONNECTOR: 'DLT_CONNECTOR_ROLE',
  },
}))
jest.mock('@/auth/JWT', () => ({ verifyOrRenew: mockVerifyOrRenew }))
jest.mock('@/data/EmailConfirmation.logic', () => ({ isConfirmationOverdue: () => false }))
jest.mock('log4js', () => ({ getLogger: () => ({ error: jest.fn() }) }))

type IsAuthorizedModule = typeof import('./isAuthorized')
type RightsModule = typeof import('@/auth/RIGHTS')
type LiteSessionModule = typeof import('@/auth/LiteSession')
let isAuthorized: IsAuthorizedModule['isAuthorized']
let RIGHTS: RightsModule['RIGHTS']
let PASSWORD_CONFIRMATION_REQUIRED: LiteSessionModule['PASSWORD_CONFIRMATION_REQUIRED']

beforeAll(async () => {
  ;({ isAuthorized } = await import('./isAuthorized'))
  ;({ RIGHTS } = await import('@/auth/RIGHTS'))
  ;({ PASSWORD_CONFIRMATION_REQUIRED } = await import('@/auth/LiteSession'))
})

const GRADIDO_ID = '7a1d1f6e-3c3b-4b8a-9d6e-1f2a3b4c5d6e'
const LITE_TOKEN = 'lite_abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG'
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.signature'
const HOUR_MS = 60 * 60 * 1000

const memberWith = (role: string | null) => ({
  id: 1,
  gradidoID: GRADIDO_ID,
  creationAllowed: true,
  emailContact: { emailChecked: true },
  userRole: role ? { role, supportDuty: false } : null,
})
const liteSessionUsed = (msAgo: number) => ({
  success: true,
  value: { id: 9, userId: 1, gradidoId: GRADIDO_ID, lastUsedAt: new Date(Date.now() - msAgo) },
})
const requestWith = (token: string, renewSession = true): Context =>
  ({ token, setHeaders: [], renewSession, requestBudget: {} }) as unknown as Context
const check = (context: Context, rights: string[]) =>
  (isAuthorized as AuthCheckerFn<Context>)(
    { context, root: {}, args: {}, info: {} } as never,
    rights as never,
  )

// reset, not only clear: a `mock…Once` a test left unused must not answer in the next one
beforeEach(() => {
  jest.resetAllMocks()
  mockFindUser.mockResolvedValue(memberWith(null))
  mockFindLiteSession.mockResolvedValue(liteSessionUsed(5 * 60 * 1000))
  mockVerifyOrRenew.mockReturnValue({
    success: true,
    value: { subject: GRADIDO_ID, token: 'successor' },
  })
})

describe('isAuthorized on a session of the usual kind', () => {
  it('lets a right of the member through and sends the successor of the token', async () => {
    const context = requestWith(JWT)
    expect(await check(context, [RIGHTS.SEND_COINS])).toBe(true)
    expect(context.setHeaders).toEqual([{ key: 'token', value: 'successor' }])
    expect(context.liteSession).toBeUndefined()
    expect(mockFindLiteSession).not.toHaveBeenCalled()
    expect(mockVerifyOrRenew).toHaveBeenCalledWith(JWT, true)
  })

  it('sends no token header where no successor is issued (renew-session: false)', async () => {
    mockVerifyOrRenew.mockReturnValue({ success: true, value: { subject: GRADIDO_ID } })
    const context = requestWith(JWT, false)
    expect(await check(context, [RIGHTS.SEND_COINS])).toBe(true)
    expect(mockVerifyOrRenew).toHaveBeenCalledWith(JWT, false)
    expect(context.setHeaders).toEqual([])
  })

  it('refuses an expired token as a session that ran out', async () => {
    mockVerifyOrRenew.mockReturnValue({
      success: false,
      error: new AuthError(AuthErrorType.TimedOut),
    })
    await expect(check(requestWith(JWT), [RIGHTS.SEND_COINS])).rejects.toThrow(
      '403.13 - Client certificate revoked',
    )
    expect(mockFindUser).not.toHaveBeenCalled()
  })

  // a forged token, or one signed with another secret: the session ends as well
  it('refuses a token that does not verify as a session that ran out', async () => {
    mockVerifyOrRenew.mockReturnValue({
      success: false,
      error: new AuthError(AuthErrorType.Unauthorized),
    })
    await expect(check(requestWith(JWT), [RIGHTS.SEND_COINS])).rejects.toThrow(
      '403.13 - Client certificate revoked',
    )
    expect(mockFindUser).not.toHaveBeenCalled()
  })
})

describe("isAuthorized on the device's long-lived sign-in", () => {
  it('lets a right of LITE_RIGHTS through, for the member of the sign-in, without a successor', async () => {
    const context = requestWith(LITE_TOKEN)
    expect(await check(context, [RIGHTS.SEND_CHAT_MESSAGE])).toBe(true)
    expect(mockFindUser).toHaveBeenCalledWith(Uuid.parse(GRADIDO_ID))
    expect(context.setHeaders).toEqual([])
    expect(context.liteSession?.id).toBe(9)
    expect(mockVerifyOrRenew).not.toHaveBeenCalled()
  })

  it.each([
    ['sending Gradido', 'USER', 'SEND_COINS'],
    ['a link with Gradido', 'USER', 'CREATE_TRANSACTION_LINK'],
    ['taking a link back', 'USER', 'DELETE_TRANSACTION_LINK'],
    ['the open links with their codes', 'USER', 'LIST_TRANSACTION_LINKS'],
    ['a thank-you card that pays', 'USER', 'MANAGE_OWN_THANK_YOU_CARD'],
    ['declaring a project account', 'USER', 'DECLARE_PROJECT_ACCOUNT'],
    ['the GDT balance', 'USER', 'GDT_BALANCE'],
    ['the GDT list', 'USER', 'LIST_GDT_ENTRIES'],
    ['a new address', 'USER', 'MANAGE_OWN_EMAIL'],
    ['the guarantor code', 'USER', 'GUARANTOR_CODE'],
    ['another long-lived sign-in', 'USER', 'START_LITE_SESSION'],
    ['a new picture of oneself', 'USER', 'MANAGE_OWN_AVATAR'],
    ["the admin's list of contributions", 'ADMIN', 'ADMIN_LIST_CONTRIBUTIONS'],
  ])('asks for the password for %s, which the member holds', async (_, role, right) => {
    mockFindUser.mockResolvedValue(memberWith(role === 'USER' ? null : role))
    await expect(check(requestWith(LITE_TOKEN), [right])).rejects.toThrow(
      PASSWORD_CONFIRMATION_REQUIRED,
    )
  })

  it('refuses a right the member does not hold at all, as without the sign-in', async () => {
    await expect(check(requestWith(LITE_TOKEN), [RIGHTS.ADMIN_LIST_CONTRIBUTIONS])).rejects.toThrow(
      '401 Unauthorized',
    )
  })

  it('refuses a sign-in that ended as a session that ran out', async () => {
    mockFindLiteSession.mockResolvedValue({ success: false, error: new Error('none') })
    await expect(check(requestWith(LITE_TOKEN), [RIGHTS.READ_OWN_CHAT])).rejects.toThrow(
      '403.13 - Client certificate revoked',
    )
    expect(mockFindUser).not.toHaveBeenCalled()
  })

  it('writes down a use of the member once the last one written is an hour old', async () => {
    mockFindLiteSession.mockResolvedValue(liteSessionUsed(HOUR_MS + 1000))
    await check(requestWith(LITE_TOKEN), [RIGHTS.READ_OWN_CHAT])
    expect(mockTouchLiteSession).toHaveBeenCalledWith(9, expect.any(Date))
  })

  it('writes down no use within the hour', async () => {
    await check(requestWith(LITE_TOKEN), [RIGHTS.READ_OWN_CHAT])
    expect(mockTouchLiteSession).not.toHaveBeenCalled()
  })

  it('writes down no use for a question the wallet asked on its own', async () => {
    mockFindLiteSession.mockResolvedValue(liteSessionUsed(HOUR_MS + 1000))
    await check(requestWith(LITE_TOKEN, false), [RIGHTS.READ_OWN_CHAT])
    expect(mockTouchLiteSession).not.toHaveBeenCalled()
  })
})
