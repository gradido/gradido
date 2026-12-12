// AI-GENERATED — not an architecture reference
// Unit test: what the e-mail change decides - which rows it writes, which mails go where,
// what it refuses - with the database, the mails and the password check as fakes. The queries
// themselves are tested in database/src/queries/userContacts.test.ts; a few runs through Apollo
// against the database, the member lock above all, in EmailChangeResolver.database.test.ts;
// whether a code from the change opens setPassword or queryOptIn is UserResolver's question
// (UserResolver.test.ts).
//
// Written to run under jest (today) and `bun test --isolate` (later) alike: the fakes are
// declared before `jest.mock`, each factory hands out its own fakes, and the module under test
// is imported in `beforeAll`.
import { PasswordEncryptionType } from '@enum/PasswordEncryptionType'
import { OptInType } from 'shared'
import { CONFIG } from '@/config'
import type { Context } from '@/server/context'

class mockLogError extends Error {}
class mockDuplicateEntryError extends Error {}

/** The member lock: what the resolver does under it runs against this transaction. */
const TX = { name: 'the member lock' }
/** Whether each transaction was committed or rolled back - a refusal must not roll a release back. */
const mockTransactions: { options: unknown; outcome?: 'committed' | 'rolled back' }[] = []

const mockDatabase = {
  AccountState: { ACTIVATED: 'ACTIVATED' },
  EventType: {
    EMAIL_ADMIN_CONFIRMATION: 'EMAIL_ADMIN_CONFIRMATION',
    EMAIL_CHANGE_CONFIRMED: 'EMAIL_CHANGE_CONFIRMED',
    EMAIL_CHANGE_REQUEST: 'EMAIL_CHANGE_REQUEST',
  },
  DBDuplicateEntryError: mockDuplicateEntryError,
  issuedAt: (row: { updatedAt?: Date | null; createdAt: Date }) => row.updatedAt || row.createdAt,
  typeOrmUserToDbLoginUser: (user: unknown) => user,
  typeOrmUserToUserSelect: (user: unknown) => user,
  drizzleDb: () => ({
    transaction: async (work: (tx: unknown) => Promise<unknown>, options: unknown) => {
      const transaction: (typeof mockTransactions)[number] = { options }
      mockTransactions.push(transaction)
      try {
        const result = await work(TX)
        transaction.outcome = 'committed'
        return result
      } catch (error) {
        transaction.outcome = 'rolled back'
        throw error
      }
    },
  }),
  dbEmailTaken: jest.fn(),
  dbFindEmailChangeState: jest.fn(),
  dbFindOldestUserContact: jest.fn(),
  dbFindPendingEmailChangeByCode: jest.fn(),
  dbFindPendingEmailChangeByVetoCode: jest.fn(),
  dbFindUserContactByUserAndOptInType: jest.fn(),
  dbFindUserWithContactById: jest.fn(),
  dbInsertEvent: jest.fn(),
  dbInsertUserContact: jest.fn(),
  dbLockUserRowDrizzle: jest.fn(),
  dbPurgeExpiredEmailChanges: jest.fn(),
  dbRemoveUserContact: jest.fn(),
  dbUserContactUpdate: jest.fn(),
  dbUserUpdateFields: jest.fn(),
  dbUserUpdatePassword: jest.fn(),
}
const mockCore = {
  sendAccountActivationEmail: jest.fn(),
  sendEmailChangeConfirmEmail: jest.fn(),
  sendEmailChangeDoneEmail: jest.fn(),
  sendEmailChangeNoticeEmail: jest.fn(),
  sendEmailChangeSupportEmail: jest.fn(),
}
const mockVerifyPassword = jest.fn()
const mockEncryptPassword = jest.fn()
const mockMakeEventMatchingEntry = jest.fn()

jest.mock('@/server/LogError', () => ({ LogError: mockLogError }))
jest.mock('database', () => mockDatabase)
jest.mock('core', () => mockCore)
jest.mock('@/password/PasswordEncryptor', () => ({
  verifyPassword: mockVerifyPassword,
  encryptPassword: mockEncryptPassword,
}))
jest.mock('./util/makeEventMatchingEntry', () => ({
  makeEventMatchingEntry: mockMakeEventMatchingEntry,
}))

type ResolverModule = typeof import('./EmailChangeResolver')
type ContextModule = typeof import('@/server/context')
let EmailChangeResolver: ResolverModule['EmailChangeResolver']
let newRequestBudget: ContextModule['newRequestBudget']

const PASSWORD = 'Aa12345_'
const CODE_INVALID = 'Invalid or expired code'
const ALREADY_SENT = 'Email already sent less than 10 minutes ago'
const CHANGE_LINK = 'https://wallet.test/emailChange/'
const SET_PASSWORD_LINK = 'https://wallet.test/setPassword/'
const SUPPORT_MAIL = 'support@community.test'

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000)
const hoursAgo = (hours: number) => minutesAgo(hours * 60)

type Contact = {
  id: number
  userId: number
  email: string
  emailChecked: boolean
  emailOptInTypeId: OptInType
  emailVerificationCode: bigint
  changeVetoCode: bigint | null
  createdAt: Date
  updatedAt: Date | null
  deletedAt: Date | null
}

const contact = (fields: Partial<Contact> & Pick<Contact, 'id' | 'email'>): Contact => ({
  userId: 1,
  emailChecked: true,
  emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
  emailVerificationCode: 1000n + BigInt(fields.id),
  changeVetoCode: null,
  createdAt: hoursAgo(24 * 400),
  updatedAt: null,
  deletedAt: null,
  ...fields,
})

/** The address in force, and the one the GDT server knows bibi by. */
const CURRENT = contact({ id: 10, email: 'bibi@bloxberg.de' })
const FIRST = contact({ id: 9, email: 'bibi-first@bloxberg.de' })

/** A change that is running: a fresh row for an address bibi never had. */
const freshChange = (fields: Partial<Contact> = {}) =>
  contact({
    id: 20,
    email: 'bibi-new@bloxberg.de',
    emailChecked: false,
    emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
    emailVerificationCode: 7001n,
    changeVetoCode: 7002n,
    createdAt: hoursAgo(1),
    ...fields,
  })

/** A change back to an address bibi held before: her own confirmed row, borrowed. */
const takeBack = (fields: Partial<Contact> = {}) =>
  contact({
    id: 8,
    email: 'bibi-earlier@bloxberg.de',
    emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
    emailVerificationCode: 8001n,
    changeVetoCode: 8002n,
    updatedAt: hoursAgo(1),
    ...fields,
  })

const BIBI = {
  id: 1,
  gradidoId: 'bibi-gradido-id',
  passwordEncryptionType: PasswordEncryptionType.GRADIDO_ID,
  firstName: 'Bibi',
  lastName: 'Bloxberg',
  alias: 'bibi',
  language: 'de',
  emailContact: CURRENT,
}

const state = (fields: Record<string, unknown> = {}) => ({
  user: BIBI,
  currentContact: CURRENT,
  pending: null,
  byEmail: null,
  lastRequestAt: null,
  ...fields,
})

const contextOf = (user: unknown = BIBI): Context =>
  ({ token: null, setHeaders: [], requestBudget: newRequestBudget(), user }) as unknown as Context

const resolver = () => new EmailChangeResolver()
const request = (email: string, password = PASSWORD, user: unknown = BIBI) =>
  resolver().requestEmailChange(email, password, contextOf(user))

/** The row the change was written into: inserted, or borrowed and updated. */
const insertedRow = () => mockDatabase.dbInsertUserContact.mock.calls[0][0]
const updateOf = (id: number) =>
  mockDatabase.dbUserContactUpdate.mock.calls.find(([rowId]) => rowId === id)?.[1]

/** A code was written, and it is not the one before (an update without one passes `not.toBe`). */
const expectNewCode = (written: unknown, before: unknown) => {
  expect(typeof written).toBe('bigint')
  expect(written).not.toBe(before)
}

/** Nothing about the rows was written. */
const expectNoRowWrites = () => {
  expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
  expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
  expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
  expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
}

/** A take-back ends restored: a confirmed address again, and the mailed code no longer on it. */
const expectRestored = (row: Contact) => {
  expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
  const restored = updateOf(row.id)
  expect(restored).toMatchObject({
    emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
    changeVetoCode: null,
  })
  // ⛔ A REGISTER row's code sets a password: the mailed one must not survive the release.
  expectNewCode(restored.emailVerificationCode, row.emailVerificationCode)
  expect(mockDatabase.dbUserContactUpdate).toHaveBeenCalledWith(row.id, restored, TX)
}

beforeAll(async () => {
  ;({ EmailChangeResolver } = await import('./EmailChangeResolver'))
  ;({ newRequestBudget } = await import('@/server/context'))
  CONFIG.EMAIL_CODE_VALID_TIME = 1440
  CONFIG.EMAIL_CODE_REQUEST_TIME = 10
  CONFIG.EMAIL_LINK_EMAIL_CHANGE = CHANGE_LINK
  CONFIG.EMAIL_LINK_SETPASSWORD = SET_PASSWORD_LINK
  CONFIG.COMMUNITY_SUPPORT_MAIL = SUPPORT_MAIL
})

// Reset, not only clear: a `mock…Once` a test left unused must not answer in the next one.
// Only these fakes - `jest.resetAllMocks` would also empty the log4js fake of the test setup.
const ownFakes = [
  ...Object.values(mockDatabase).filter((value) => jest.isMockFunction(value)),
  ...Object.values(mockCore),
  mockVerifyPassword,
  mockEncryptPassword,
  mockMakeEventMatchingEntry,
] as jest.Mock[]

beforeEach(() => {
  for (const fake of ownFakes) {
    fake.mockReset()
  }
  mockTransactions.length = 0
  mockVerifyPassword.mockResolvedValue(true)
  mockDatabase.dbFindEmailChangeState.mockResolvedValue(state())
  mockDatabase.dbInsertUserContact.mockResolvedValue({ success: true, value: 99 })
  mockDatabase.dbUserContactUpdate.mockResolvedValue(1)
  mockDatabase.dbRemoveUserContact.mockResolvedValue(1)
  mockDatabase.dbFindOldestUserContact.mockResolvedValue(FIRST)
})

describe('requestEmailChange', () => {
  it('refuses without the right password - and writes nothing', async () => {
    mockVerifyPassword.mockResolvedValue(false)
    await expect(request('bibi-new@bloxberg.de', 'Wrong123_')).rejects.toThrow(
      'Password is invalid',
    )
    expect(mockTransactions).toEqual([])
    expectNoRowWrites()
    expect(mockCore.sendEmailChangeConfirmEmail).not.toHaveBeenCalled()
  })

  // Under the legacy type the address salts the password: moving the marker would lock bibi out.
  it('re-keys a password salted by the address to the gradido id first', async () => {
    mockEncryptPassword.mockResolvedValue(4711n)
    await request('bibi-new@bloxberg.de', PASSWORD, {
      ...BIBI,
      passwordEncryptionType: PasswordEncryptionType.EMAIL,
    })
    expect(mockEncryptPassword).toHaveBeenCalledWith(
      { passwordEncryptionType: PasswordEncryptionType.GRADIDO_ID, gradidoId: BIBI.gradidoId },
      PASSWORD,
    )
    expect(mockDatabase.dbUserUpdatePassword).toHaveBeenCalledWith(
      BIBI.id,
      PasswordEncryptionType.GRADIDO_ID,
      4711n,
    )
  })

  it('leaves a password keyed to the gradido id alone', async () => {
    await request('bibi-new@bloxberg.de')
    expect(mockDatabase.dbUserUpdatePassword).not.toHaveBeenCalled()
  })

  it('refuses what is no e-mail address', async () => {
    await expect(request('bibi-at-bloxberg')).rejects.toThrow('Invalid email address')
    expect(mockTransactions).toEqual([])
  })

  it('decides under the member lock, in REPEATABLE READ', async () => {
    await request('bibi-new@bloxberg.de')
    expect(mockTransactions).toEqual([
      { options: { isolationLevel: 'repeatable read' }, outcome: 'committed' },
    ])
    expect(mockDatabase.dbLockUserRowDrizzle).toHaveBeenCalledWith(BIBI.id, TX)
    const [locked] = mockDatabase.dbLockUserRowDrizzle.mock.invocationCallOrder
    const [read] = mockDatabase.dbFindEmailChangeState.mock.invocationCallOrder
    expect(locked).toBeLessThan(read)
  })

  it('frees the address from a change somebody else let run out, before it looks', async () => {
    await request(' Bibi-New@Bloxberg.de ')
    expect(mockDatabase.dbPurgeExpiredEmailChanges).toHaveBeenCalledWith(
      expect.any(Date),
      'bibi-new@bloxberg.de',
      TX,
    )
    const cutoff: Date = mockDatabase.dbPurgeExpiredEmailChanges.mock.calls[0][0]
    expect(Math.abs(cutoff.getTime() - hoursAgo(24).getTime())).toBeLessThan(5000)
    const [purged] = mockDatabase.dbPurgeExpiredEmailChanges.mock.invocationCallOrder
    const [read] = mockDatabase.dbFindEmailChangeState.mock.invocationCallOrder
    expect(purged).toBeLessThan(read)
    expect(mockDatabase.dbFindEmailChangeState).toHaveBeenCalledWith(
      BIBI.id,
      'bibi-new@bloxberg.de',
      TX,
    )
  })

  it('refuses the address the account already has, whatever its case', async () => {
    await expect(request('Bibi@Bloxberg.de')).rejects.toThrow(
      'This is already the email address of this account',
    )
    expectNoRowWrites()
  })

  // Two tabs: the request's context is a snapshot from before a confirm in the other tab.
  it('takes the address in force from under the lock, not from the request', async () => {
    const moved = contact({ id: 11, email: 'bibi-moved@bloxberg.de' })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(state({ currentContact: moved }))
    await expect(request('bibi-moved@bloxberg.de')).rejects.toThrow(
      'This is already the email address of this account',
    )
    expectNoRowWrites()
  })

  it('fails without the state of the member', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(undefined)
    await expect(request('bibi-new@bloxberg.de')).rejects.toThrow(
      'Error requesting the email change',
    )
  })

  it('refuses a second request inside the resend window - and leaves the running one alone', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: freshChange(), lastRequestAt: minutesAgo(5) }),
    )
    await expect(request('bibi-other@bloxberg.de')).rejects.toThrow(ALREADY_SENT)
    expectNoRowWrites()
  })

  it('refuses an address somebody else holds', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ byEmail: contact({ id: 30, userId: 2, email: 'peter@lustig.de' }) }),
    )
    await expect(request('peter@lustig.de')).rejects.toThrow('Email address already in use')
    expectNoRowWrites()
  })

  it('refuses a deleted address of its own, as it always did', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({
        byEmail: contact({ id: 31, email: 'bibi-gone@bloxberg.de', deletedAt: new Date() }),
      }),
    )
    await expect(request('bibi-gone@bloxberg.de')).rejects.toThrow('Email address already in use')
    expectNoRowWrites()
  })

  describe('a new address', () => {
    it('is written as an unconfirmed change with two different codes, and noted as a request', async () => {
      const answer = await request(' Bibi-New@Bloxberg.de ')
      const row = insertedRow()
      expect(row).toMatchObject({
        userId: BIBI.id,
        email: 'bibi-new@bloxberg.de',
        emailChecked: false,
        emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE,
      })
      expectNewCode(row.emailVerificationCode, row.changeVetoCode)
      expect(mockDatabase.dbInsertUserContact).toHaveBeenCalledWith(row, TX)
      expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith(
        { type: 'EMAIL_CHANGE_REQUEST', affectedUserId: BIBI.id, actingUserId: BIBI.id },
        TX,
      )
      expect(answer.email).toBe('bibi-new@bloxberg.de')
    })

    it('mails the confirmation to the new address and the stop button to the one in force', async () => {
      await request('bibi-new@bloxberg.de')
      const row = insertedRow()
      expect(mockCore.sendEmailChangeConfirmEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'bibi-new@bloxberg.de',
          confirmLink: `${CHANGE_LINK}${row.emailVerificationCode}`,
        }),
      )
      expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'bibi@bloxberg.de',
          newEmail: 'bibi-new@bloxberg.de',
          revokeLink: `${CHANGE_LINK}revoke/${row.changeVetoCode}`,
        }),
      )
    })

    it('sends the stop button to the address in force under the lock, not to the snapshot', async () => {
      const moved = contact({ id: 11, email: 'bibi-moved@bloxberg.de' })
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(state({ currentContact: moved }))
      await request('bibi-new@bloxberg.de')
      expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledTimes(1)
      expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'bibi-moved@bloxberg.de' }),
      )
    })

    // A never-confirmed address may be a stranger's: they must not stop a typo correction.
    it('sends no stop button to an address that was never confirmed', async () => {
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ currentContact: { ...CURRENT, emailChecked: false } }),
      )
      await request('bibi-new@bloxberg.de')
      expect(mockCore.sendEmailChangeConfirmEmail).toHaveBeenCalledTimes(1)
      expect(mockCore.sendEmailChangeNoticeEmail).not.toHaveBeenCalled()
    })

    it('answers a lost race for the address as taken', async () => {
      mockDatabase.dbInsertUserContact.mockResolvedValue({
        success: false,
        error: new mockDuplicateEntryError('user_contacts'),
      })
      await expect(request('bibi-new@bloxberg.de')).rejects.toThrow('Email address already in use')
      expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
      expect(mockCore.sendEmailChangeConfirmEmail).not.toHaveBeenCalled()
    })

    it('keeps any other failed insert to itself', async () => {
      mockDatabase.dbInsertUserContact.mockResolvedValue({
        success: false,
        error: new Error('insert into user_contacts ... bibi-new@bloxberg.de'),
      })
      await expect(request('bibi-new@bloxberg.de')).rejects.toThrow(
        'Unexpected Server Error, please try again',
      )
    })
  })

  describe('replacing the change under way', () => {
    it("removes a fresh one - that address was never bibi's", async () => {
      const previous = freshChange()
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: previous, lastRequestAt: minutesAgo(11) }),
      )
      await request('bibi-other@bloxberg.de')
      expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(previous.id, TX)
      expect(insertedRow().email).toBe('bibi-other@bloxberg.de')
    })

    it('restores a borrowed one, never deleting it', async () => {
      const previous = takeBack()
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: previous, lastRequestAt: minutesAgo(11) }),
      )
      await request('bibi-other@bloxberg.de')
      expectRestored(previous)
    })
  })

  // Rewriting the row would move `updatedAt` and buy another window; new codes would kill
  // the links already mailed.
  it('asks again for the same address without buying another window', async () => {
    const running = freshChange({ createdAt: hoursAgo(3) })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: running, byEmail: running, lastRequestAt: minutesAgo(11) }),
    )
    const answer = await request('bibi-new@bloxberg.de')
    expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
    expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
    expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
    expect(answer.requestedAt).toEqual(running.createdAt)
    expect(mockCore.sendEmailChangeConfirmEmail).toHaveBeenCalledWith(
      expect.objectContaining({ confirmLink: `${CHANGE_LINK}${running.emailVerificationCode}` }),
    )
    expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
      expect.objectContaining({ revokeLink: `${CHANGE_LINK}revoke/${running.changeVetoCode}` }),
    )
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledTimes(1)
  })

  /**
   * Going back to an address one held before: `user_contacts.email` is unique, so nothing is
   * inserted - bibi's own row is borrowed for the change.
   */
  describe('an address bibi held before', () => {
    const earlier = () => contact({ id: 8, email: 'bibi-earlier@bloxberg.de' })

    it('is borrowed, not inserted: the same row becomes the change, with fresh codes', async () => {
      const row = earlier()
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(state({ byEmail: row }))
      const answer = await request('bibi-earlier@bloxberg.de')
      expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
      const borrowed = updateOf(row.id)
      expect(borrowed).toMatchObject({ emailOptInTypeId: OptInType.EMAIL_OPT_IN_CHANGE })
      expectNewCode(borrowed.emailVerificationCode, row.emailVerificationCode)
      expectNewCode(borrowed.changeVetoCode, borrowed.emailVerificationCode)
      expect(borrowed.updatedAt).toBeInstanceOf(Date)
      // Still confirmed: nothing in the update says otherwise.
      expect(borrowed).not.toHaveProperty('emailChecked')
      expect(mockDatabase.dbUserContactUpdate).toHaveBeenCalledWith(row.id, borrowed, TX)
      expect(answer.email).toBe('bibi-earlier@bloxberg.de')
    })

    // The stop button in the first notice must survive a repeat.
    it('keeps the codes already delivered while the change still runs', async () => {
      const running = takeBack()
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: running, byEmail: running, lastRequestAt: minutesAgo(11) }),
      )
      await request('bibi-earlier@bloxberg.de')
      expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
      expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
      expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
        expect.objectContaining({ revokeLink: `${CHANGE_LINK}revoke/${running.changeVetoCode}` }),
      )
    })

    it('starts a new change with fresh codes once the old one has run out', async () => {
      const ranOut = takeBack({ updatedAt: hoursAgo(25) })
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: ranOut, byEmail: ranOut, lastRequestAt: hoursAgo(25) }),
      )
      await request('bibi-earlier@bloxberg.de')
      const renewed = updateOf(ranOut.id)
      expectNewCode(renewed.emailVerificationCode, ranOut.emailVerificationCode)
      expectNewCode(renewed.changeVetoCode, ranOut.changeVetoCode)
      expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
    })
  })
})

describe('resendEmailChange', () => {
  const resend = (user: unknown = BIBI) => resolver().resendEmailChange(contextOf(user))

  it('says so when nothing is pending', async () => {
    await expect(resend()).rejects.toThrow('No email change is pending')
    expect(mockCore.sendEmailChangeConfirmEmail).not.toHaveBeenCalled()
  })

  it('does not renew a change that ran out - it releases it, and the release is kept', async () => {
    const ranOut = freshChange({ createdAt: hoursAgo(25) })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: ranOut, lastRequestAt: hoursAgo(25) }),
    )
    await expect(resend()).rejects.toThrow('No email change is pending')
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(ranOut.id, TX)
    expect(mockTransactions.map((transaction) => transaction.outcome)).toEqual(['committed'])
    expect(mockCore.sendEmailChangeConfirmEmail).not.toHaveBeenCalled()
  })

  it('refuses inside the resend window', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: freshChange(), lastRequestAt: minutesAgo(5) }),
    )
    await expect(resend()).rejects.toThrow(ALREADY_SENT)
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
  })

  it('sends the codes it already has, without writing to the row', async () => {
    const running = freshChange({ createdAt: hoursAgo(3) })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: running, lastRequestAt: minutesAgo(11) }),
    )
    const answer = await resend()
    expectNoRowWritesBesidesTheEvent()
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith(
      { type: 'EMAIL_CHANGE_REQUEST', affectedUserId: BIBI.id, actingUserId: BIBI.id },
      TX,
    )
    expect(answer.requestedAt).toEqual(running.createdAt)
    expect(mockCore.sendEmailChangeConfirmEmail).toHaveBeenCalledWith(
      expect.objectContaining({ confirmLink: `${CHANGE_LINK}${running.emailVerificationCode}` }),
    )
  })

  it('sends the stop button to the address in force under the lock, not to the snapshot', async () => {
    const moved = contact({ id: 11, email: 'bibi-moved@bloxberg.de' })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ currentContact: moved, pending: freshChange(), lastRequestAt: minutesAgo(11) }),
    )
    await resend()
    expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledTimes(1)
    expect(mockCore.sendEmailChangeNoticeEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'bibi-moved@bloxberg.de' }),
    )
  })
})

function expectNoRowWritesBesidesTheEvent() {
  expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
  expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
  expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
}

describe('pendingEmailChange', () => {
  const pending = () => resolver().pendingEmailChange(contextOf())

  it('has nothing to report while no change runs', async () => {
    await expect(pending()).resolves.toBeNull()
  })

  it('reports the address waiting for its click, and when the mail may go out again', async () => {
    const running = freshChange()
    const lastRequestAt = minutesAgo(3)
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ pending: running, lastRequestAt }),
    )
    await expect(pending()).resolves.toMatchObject({
      email: 'bibi-new@bloxberg.de',
      requestedAt: running.createdAt,
      resendAllowedAt: new Date(lastRequestAt.getTime() + 10 * 60 * 1000),
    })
  })

  it('releases a change that ran out and reports nothing', async () => {
    const ranOut = takeBack({ updatedAt: hoursAgo(25) })
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(state({ pending: ranOut }))
    await expect(pending()).resolves.toBeNull()
    expectRestored(ranOut)
  })
})

describe('confirmEmailChange', () => {
  const confirm = (code: string) => resolver().confirmEmailChange(code)

  const runningChange = (pending: Contact, fields: Record<string, unknown> = {}) => {
    mockDatabase.dbFindPendingEmailChangeByCode.mockResolvedValue(pending)
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(state({ pending, ...fields }))
  }

  it('reads a code that cannot be one of ours like an unknown one', async () => {
    await expect(confirm('not-a-code')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbFindPendingEmailChangeByCode).not.toHaveBeenCalled()
  })

  it('refuses a code nobody has', async () => {
    await expect(confirm('4711')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbFindPendingEmailChangeByCode).toHaveBeenCalledWith(4711n)
    expect(mockTransactions).toEqual([])
  })

  describe('decides again under the lock', () => {
    it('refuses where the change was released meanwhile', async () => {
      mockDatabase.dbFindPendingEmailChangeByCode.mockResolvedValue(freshChange())
      await expect(confirm('7001')).rejects.toThrow(CODE_INVALID)
      expect(mockDatabase.dbLockUserRowDrizzle).toHaveBeenCalledWith(BIBI.id, TX)
      expect(mockDatabase.dbUserUpdateFields).not.toHaveBeenCalled()
    })

    it('refuses where the change was replaced by another', async () => {
      mockDatabase.dbFindPendingEmailChangeByCode.mockResolvedValue(freshChange())
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: freshChange({ id: 21, emailVerificationCode: 7101n }) }),
      )
      await expect(confirm('7001')).rejects.toThrow(CODE_INVALID)
      expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
    })

    it('refuses where the same row carries new codes since', async () => {
      mockDatabase.dbFindPendingEmailChangeByCode.mockResolvedValue(freshChange())
      mockDatabase.dbFindEmailChangeState.mockResolvedValue(
        state({ pending: freshChange({ emailVerificationCode: 7101n }) }),
      )
      await expect(confirm('7001')).rejects.toThrow(CODE_INVALID)
      expect(mockDatabase.dbUserContactUpdate).not.toHaveBeenCalled()
    })
  })

  it('refuses a change that ran out, and the release of its row is kept', async () => {
    const ranOut = freshChange({ createdAt: hoursAgo(25) })
    runningChange(ranOut)
    await expect(confirm('7001')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(ranOut.id, TX)
    expect(mockTransactions.map((transaction) => transaction.outcome)).toEqual(['committed'])
    expect(mockDatabase.dbUserUpdateFields).not.toHaveBeenCalled()
  })

  describe('a change to a new address', () => {
    it('settles the row: confirmed, no longer in flight, and the link dead', async () => {
      const pending = freshChange()
      runningChange(pending)
      await expect(confirm('7001')).resolves.toBe('bibi-new@bloxberg.de')
      const settled = updateOf(pending.id)
      expect(settled).toMatchObject({
        emailChecked: true,
        changeVetoCode: null,
        emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
      })
      expectNewCode(settled.emailVerificationCode, pending.emailVerificationCode)
      expect(mockDatabase.dbUserContactUpdate).toHaveBeenCalledWith(pending.id, settled, TX)
    })

    it('moves the account to the new address, keeps the old row, and notes it', async () => {
      runningChange(freshChange())
      await confirm('7001')
      expect(mockDatabase.dbUserUpdateFields).toHaveBeenCalledWith(
        BIBI.id,
        { emailId: 20, accountState: 'ACTIVATED' },
        TX,
      )
      // The old row stays - it may be the address the GDT server knows bibi by.
      expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
      expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith(
        { type: 'EMAIL_CHANGE_CONFIRMED', affectedUserId: BIBI.id, actingUserId: BIBI.id },
        TX,
      )
    })

    it('tells both addresses, and the support the address the GDT server knows', async () => {
      runningChange(freshChange())
      await confirm('7001')
      expect(mockCore.sendEmailChangeDoneEmail).toHaveBeenCalledTimes(2)
      expect(mockCore.sendEmailChangeDoneEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'bibi-new@bloxberg.de',
          oldEmail: 'bibi@bloxberg.de',
          newEmail: 'bibi-new@bloxberg.de',
        }),
      )
      expect(mockCore.sendEmailChangeDoneEmail).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'bibi@bloxberg.de' }),
      )
      expect(mockDatabase.dbFindOldestUserContact).toHaveBeenCalledWith(BIBI.id)
      expect(mockCore.sendEmailChangeSupportEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          email: SUPPORT_MAIL,
          language: 'en',
          oldEmail: 'bibi@bloxberg.de',
          newEmail: 'bibi-new@bloxberg.de',
          gdtEmail: 'bibi-first@bloxberg.de',
          takeBack: false,
          typoCorrection: false,
        }),
      )
    })

    it('makes the entry an event link noted for the account it confirms', async () => {
      runningChange(freshChange())
      await confirm('7001')
      expect(mockMakeEventMatchingEntry).toHaveBeenCalledWith(BIBI.id)
    })
  })

  // A never-confirmed address was never anybody's key, and may be a stranger's.
  it('drops a never-confirmed old address and tells it nothing', async () => {
    const typo = { ...CURRENT, emailChecked: false }
    runningChange(freshChange(), { currentContact: typo })
    mockDatabase.dbFindOldestUserContact.mockResolvedValue(undefined)
    await confirm('7001')
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(typo.id, TX)
    expect(mockCore.sendEmailChangeDoneEmail).toHaveBeenCalledTimes(1)
    expect(mockCore.sendEmailChangeDoneEmail).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'bibi-new@bloxberg.de' }),
    )
    expect(mockCore.sendEmailChangeSupportEmail).toHaveBeenCalledWith(
      expect.objectContaining({ typoCorrection: true, gdtEmail: 'bibi@bloxberg.de' }),
    )
  })

  it('moves the marker back onto a borrowed row, adding and removing nothing', async () => {
    const back = takeBack()
    runningChange(back)
    await expect(confirm('8001')).resolves.toBe('bibi-earlier@bloxberg.de')
    expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
    expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
    expect(mockDatabase.dbUserUpdateFields).toHaveBeenCalledWith(
      BIBI.id,
      { emailId: back.id, accountState: 'ACTIVATED' },
      TX,
    )
    expect(mockCore.sendEmailChangeSupportEmail).toHaveBeenCalledWith(
      expect.objectContaining({ takeBack: true }),
    )
  })

  // A registration on the same address deletes the row without the member's lock.
  it('refuses where the row was deleted meanwhile, and moves nothing', async () => {
    runningChange(freshChange())
    mockDatabase.dbUserContactUpdate.mockResolvedValue(0)
    await expect(confirm('7001')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbUserUpdateFields).not.toHaveBeenCalled()
    expect(mockCore.sendEmailChangeDoneEmail).not.toHaveBeenCalled()
  })

  // The caller is anonymous: what failed inside stays inside.
  it('keeps an internal error off the public confirmation page', async () => {
    runningChange(freshChange())
    mockDatabase.dbUserUpdateFields.mockRejectedValue(new Error('update users ... bibi'))
    await expect(confirm('7001')).rejects.toThrow('Error confirming the email change')
    expect(mockTransactions.map((transaction) => transaction.outcome)).toEqual(['rolled back'])
    expect(mockCore.sendEmailChangeDoneEmail).not.toHaveBeenCalled()
  })
})

describe('revokeEmailChange', () => {
  const revoke = (vetoCode: string) => resolver().revokeEmailChange(vetoCode)

  it('refuses a code nobody has', async () => {
    await expect(revoke('4711')).rejects.toThrow(CODE_INVALID)
    expect(mockTransactions).toEqual([])
  })

  it('drops a fresh change and frees its address', async () => {
    const pending = freshChange()
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValue(pending)
    await expect(revoke('7002')).resolves.toBe(true)
    expect(mockDatabase.dbFindPendingEmailChangeByVetoCode).toHaveBeenLastCalledWith(7002n, TX)
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(pending.id, TX)
  })

  it('refuses where the change was released meanwhile', async () => {
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValueOnce(freshChange())
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValueOnce(null)
    await expect(revoke('7002')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbRemoveUserContact).not.toHaveBeenCalled()
  })

  // The notice promised the change lapses on its own: a late click must not report a stop.
  it('answers a run-out change as invalid - and still keeps the release', async () => {
    const ranOut = freshChange({ createdAt: hoursAgo(25) })
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValue(ranOut)
    await expect(revoke('7002')).rejects.toThrow(CODE_INVALID)
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(ranOut.id, TX)
    expect(mockTransactions.map((transaction) => transaction.outcome)).toEqual(['committed'])
  })

  it('restores a borrowed row instead of deleting it', async () => {
    const back = takeBack()
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValue(back)
    await expect(revoke('8002')).resolves.toBe(true)
    expectRestored(back)
  })

  it('restores a borrowed row whose change ran out, too', async () => {
    const back = takeBack({ updatedAt: hoursAgo(25) })
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValue(back)
    await expect(revoke('8002')).rejects.toThrow(CODE_INVALID)
    expectRestored(back)
  })

  it('keeps an internal error off the public page', async () => {
    mockDatabase.dbFindPendingEmailChangeByVetoCode.mockResolvedValue(freshChange())
    mockDatabase.dbRemoveUserContact.mockRejectedValue(new Error('delete ... bibi-new'))
    await expect(revoke('7002')).rejects.toThrow('Error revoking the email change')
  })
})

describe('cancelEmailChange', () => {
  const cancel = () => resolver().cancelEmailChange(contextOf())

  it('drops a fresh change', async () => {
    mockDatabase.dbFindUserContactByUserAndOptInType.mockResolvedValue(freshChange())
    await expect(cancel()).resolves.toBe(true)
    expect(mockDatabase.dbFindUserContactByUserAndOptInType).toHaveBeenCalledWith(
      BIBI.id,
      OptInType.EMAIL_OPT_IN_CHANGE,
      TX,
    )
    expect(mockDatabase.dbRemoveUserContact).toHaveBeenCalledWith(20, TX)
  })

  it('restores a borrowed row, and the mailed code dies with the change', async () => {
    const back = takeBack()
    mockDatabase.dbFindUserContactByUserAndOptInType.mockResolvedValue(back)
    await expect(cancel()).resolves.toBe(true)
    expectRestored(back)
  })

  it('answers true where nothing was pending, and writes nothing', async () => {
    await expect(cancel()).resolves.toBe(true)
    expectNoRowWrites()
  })
})

describe('adminEmailStatus', () => {
  const status = (userId = BIBI.id) => resolver().adminEmailStatus(userId)

  it('names the oldest living address as the one the GDT server is asked with', async () => {
    await expect(status()).resolves.toEqual({
      gdtEmail: 'bibi-first@bloxberg.de',
      currentConfirmed: true,
      pendingEmail: null,
      pendingSince: null,
    })
    expect(mockDatabase.dbFindOldestUserContact).toHaveBeenCalledWith(BIBI.id)
  })

  it('shows a change under way, and since when', async () => {
    const running = freshChange()
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(
      state({ currentContact: { ...CURRENT, emailChecked: false }, pending: running }),
    )
    mockDatabase.dbFindOldestUserContact.mockResolvedValue(undefined)
    await expect(status()).resolves.toEqual({
      gdtEmail: 'bibi@bloxberg.de',
      currentConfirmed: false,
      pendingEmail: 'bibi-new@bloxberg.de',
      pendingSince: running.createdAt,
    })
  })

  it('refuses a member nobody has', async () => {
    mockDatabase.dbFindEmailChangeState.mockResolvedValue(undefined)
    await expect(status(4711)).rejects.toBeInstanceOf(mockLogError)
  })
})

describe('adminReplaceUnconfirmedEmail', () => {
  const PETER = { id: 2 }
  const RAEUBER = {
    id: 3,
    firstName: 'Räuber',
    lastName: 'Hotzenplotz',
    language: 'de',
    emailContact: contact({
      id: 40,
      userId: 3,
      email: 'raeuber@hotzenplotz.de',
      emailChecked: false,
    }),
  }
  const replace = (email: string, userId = RAEUBER.id) =>
    resolver().adminReplaceUnconfirmedEmail(userId, email, contextOf(PETER))

  beforeEach(() => {
    mockDatabase.dbFindUserWithContactById.mockResolvedValue(RAEUBER)
    mockDatabase.dbEmailTaken.mockResolvedValue(false)
  })

  it('corrects a never-confirmed address in place, with a new activation link', async () => {
    await expect(replace(' Raeuber@Hotzenplotz.org ')).resolves.toBe('raeuber@hotzenplotz.org')
    expect(mockDatabase.dbInsertUserContact).not.toHaveBeenCalled()
    const corrected = updateOf(RAEUBER.emailContact.id)
    expect(corrected).toMatchObject({
      email: 'raeuber@hotzenplotz.org',
      emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
    })
    expectNewCode(corrected.emailVerificationCode, RAEUBER.emailContact.emailVerificationCode)
    expect(mockCore.sendAccountActivationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'raeuber@hotzenplotz.org',
        activationLink: `${SET_PASSWORD_LINK}${corrected.emailVerificationCode}`,
      }),
    )
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith({
      type: 'EMAIL_ADMIN_CONFIRMATION',
      affectedUserId: RAEUBER.id,
      actingUserId: PETER.id,
    })
  })

  it("refuses to touch a confirmed address - that is the member's own to change", async () => {
    mockDatabase.dbFindUserWithContactById.mockResolvedValue({ ...BIBI })
    await expect(replace('somebody@else.org', BIBI.id)).rejects.toThrow(
      'The address is confirmed - only the member can change it',
    )
    expectNoRowWrites()
  })

  it('refuses what is no e-mail address', async () => {
    await expect(replace('raeuber-at-hotzenplotz')).rejects.toThrow('Invalid email address')
    expectNoRowWrites()
  })

  it('frees the address from a change that ran out, then refuses it where it is still taken', async () => {
    mockDatabase.dbEmailTaken.mockResolvedValue(true)
    await expect(replace('peter@lustig.de')).rejects.toThrow('Email address already in use')
    expect(mockDatabase.dbPurgeExpiredEmailChanges).toHaveBeenCalledWith(
      expect.any(Date),
      'peter@lustig.de',
    )
    const [purged] = mockDatabase.dbPurgeExpiredEmailChanges.mock.invocationCallOrder
    const [asked] = mockDatabase.dbEmailTaken.mock.invocationCallOrder
    expect(purged).toBeLessThan(asked)
    expectNoRowWrites()
  })

  it('refuses a member nobody has', async () => {
    mockDatabase.dbFindUserWithContactById.mockResolvedValue(null)
    await expect(replace('raeuber@hotzenplotz.org', 4711)).rejects.toBeInstanceOf(mockLogError)
  })
})
