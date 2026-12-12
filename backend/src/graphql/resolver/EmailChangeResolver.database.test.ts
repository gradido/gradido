// AI-GENERATED — not an architecture reference
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironment } from '@test/helpers'
import { CONFIG as CORE_CONFIG } from 'core'
import {
  AppDatabase,
  DbUser,
  dbInsertEvent,
  dbLockUserRowDrizzle,
  drizzleDb,
  EventType,
  userContactsTable,
  usersTable,
} from 'database'
import { and, eq } from 'drizzle-orm'
import { GraphQLError } from 'graphql'
import { OptInType, UserContactType } from 'shared'
import { CONFIG } from '@/config'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import {
  adminReplaceUnconfirmedEmail,
  cancelEmailChange,
  confirmEmailChange,
  login,
  requestEmailChange,
  resendEmailChange,
  revokeEmailChange,
  setPassword,
} from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { garrickOllivander } from '@/seeds/users/garrick-ollivander'
import { peterLustig } from '@/seeds/users/peter-lustig'

/**
 * The e-mail change through Apollo against the database: a few runs that show the parts
 * working together - rights, queries, the member lock, the transactions and what the database
 * fills in itself. Every decision of the resolver, edge case by edge case, is in
 * EmailChangeResolver.test.ts; the queries alone in database/src/queries/userContacts.test.ts.
 */
// The mails are not this file's matter; nothing is sent.
jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendEmailChangeConfirmEmail: jest.fn(),
    sendEmailChangeDoneEmail: jest.fn(),
    sendEmailChangeNoticeEmail: jest.fn(),
    sendEmailChangeSupportEmail: jest.fn(),
  }
})

let mutate: ApolloServerTestClient['mutate']
let db: AppDatabase
let bibi: DbUser
let garrick: DbUser

CONFIG.EMAIL_CODE_VALID_TIME = 1440
CONFIG.EMAIL_CODE_REQUEST_TIME = 10
CORE_CONFIG.EMAIL = false

const PASSWORD = 'Aa12345_'
const CODE_INVALID = new GraphQLError('Invalid or expired code')
const UNAUTHORIZED = new GraphQLError('401 Unauthorized')
const ALREADY_SENT = new GraphQLError('Email already sent less than 10 minutes ago')

const loginAs = (email: string) =>
  mutate({ mutation: login, variables: { email, password: PASSWORD } })

/** Signs in and proves it: a refusal must not come from a session that never started. */
const signInAs = async (email: string) => {
  await expect(loginAs(email)).resolves.toMatchObject({ errors: undefined })
}

/** A confirmed member of their own for each test, so no test lives on what another left. */
const memberCalled = (name: string) =>
  userFactoryDrizzle({
    alias: `${name}O`,
    email: `${name.toLowerCase()}@example.org`,
    firstName: name,
    lastName: 'Of Tests',
    emailChecked: true,
    language: 'de',
  })

const request = (email: string) =>
  mutate({ mutation: requestEmailChange, variables: { email, password: PASSWORD } })

const contactsOf = (userId: number) =>
  drizzleDb()
    .select()
    .from(userContactsTable)
    .where(eq(userContactsTable.userId, userId))
    .orderBy(userContactsTable.createdAt)

const pendingRow = async (userId: number) =>
  (
    await drizzleDb()
      .select()
      .from(userContactsTable)
      .where(
        and(
          eq(userContactsTable.userId, userId),
          eq(userContactsTable.emailOptInTypeId, OptInType.EMAIL_OPT_IN_CHANGE),
        ),
      )
  )[0] ?? null

/**
 * The rate limit reads the request event, not the clock - so instead of faking timers (which
 * would also age the login token) the events are aged by hand. Through mysql2 with a bare Date,
 * as the application writes them.
 */
const ageRequestEvents = async (userId: number, minutesAgo: number) => {
  await db
    .getDataSource()
    .query('UPDATE events SET created_at = ? WHERE type = ? AND affected_user_id = ?', [
      new Date(Date.now() - minutesAgo * 60 * 1000),
      'EMAIL_CHANGE_REQUEST',
      userId,
    ])
}

/**
 * Whether another connection of this test database is stuck in the member lock's
 * `SELECT … FROM users … FOR UPDATE`. Read from the process list: MariaDB does not show such a
 * waiting statement as LOCK WAIT in INNODB_TRX, and the process list shows the connections of
 * the same user without the PROCESS privilege. By database, so a test in another database on
 * the same server does not count.
 */
const theMemberLockIsAwaited = async (): Promise<boolean> => {
  const [row] = await db.getDataSource().query(
    `SELECT COUNT(*) AS waiting
       FROM information_schema.PROCESSLIST
      WHERE DB = DATABASE()
        AND ID <> CONNECTION_ID()
        AND COMMAND = 'Query'
        AND INFO LIKE '%FROM \`users\`%'
        AND INFO LIKE '%FOR UPDATE%'`,
  )
  return Number(row.waiting) > 0
}

/** Polls until `reached` holds, and fails once `boundMs` have passed without it. */
const until = async (reached: () => Promise<boolean>, what: string, boundMs = 5000) => {
  const deadline = Date.now() + boundMs
  while (!(await reached())) {
    if (Date.now() > deadline) {
      throw new Error(`not reached within ${boundMs} ms: ${what}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

/** Only `updated_at`: it alone drives expiry, and `created_at` orders the history. */
const ageContactRow = async (id: number, hoursAgo: number) => {
  const then = new Date(Date.now() - hoursAgo * 60 * 60 * 1000)
  await db.getDataSource().query('UPDATE user_contacts SET updated_at = ? WHERE id = ?', [then, id])
}

beforeAll(async () => {
  const testEnv = await testEnvironment()
  mutate = testEnv.mutate
  db = testEnv.db
  await cleanDB()
  bibi = await userFactoryDrizzle(bibiBloxberg)
  // Peter is the admin of the seeds; Garrick's address was never confirmed.
  await userFactoryDrizzle(peterLustig)
  garrick = await userFactoryDrizzle(garrickOllivander)
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('EmailChangeResolver against the database', () => {
  afterEach(() => {
    resetToken()
  })

  it('runs a change from the request to the confirmation, and keeps the old row', async () => {
    await signInAs('bibi@bloxberg.de')
    await expect(request(' Bibi-New@Bloxberg.de ')).resolves.toMatchObject({
      data: { requestEmailChange: { email: 'bibi-new@bloxberg.de' } },
      errors: undefined,
    })
    const requested = await pendingRow(bibi.id)
    expect(requested?.emailChecked).toBeFalsy()

    // `updated_at` moves on every write by itself (ON UPDATE) - a resend that wrote to the row
    // would buy the change another window.
    await ageRequestEvents(bibi.id, 11)
    await expect(mutate({ mutation: resendEmailChange })).resolves.toMatchObject({
      errors: undefined,
    })
    const resent = await pendingRow(bibi.id)
    expect(resent?.updatedAt).toEqual(requested?.updatedAt)
    expect(resent?.emailVerificationCode).toBe(requested?.emailVerificationCode)

    // The link from the mail is opened by nobody who is signed in.
    resetToken()
    await expect(
      mutate({
        mutation: confirmEmailChange,
        variables: { code: String(requested?.emailVerificationCode) },
      }),
    ).resolves.toMatchObject({
      data: { confirmEmailChange: 'bibi-new@bloxberg.de' },
      errors: undefined,
    })
    const [user] = await drizzleDb().select().from(usersTable).where(eq(usersTable.id, bibi.id))
    expect(user.emailId).toBe(requested?.id)
    expect((await contactsOf(bibi.id)).map((row) => row.email)).toEqual([
      'bibi@bloxberg.de',
      'bibi-new@bloxberg.de',
    ])
    await signInAs('bibi-new@bloxberg.de')
  })

  // Everything that moves a change decides under the member's row lock. Here the test holds it,
  // writes a request meanwhile, and lets go: the request must have waited, and must see it.
  it('decides under the member lock: a request waits for it and sees what was written meanwhile', async () => {
    const lena = await memberCalled('Lena')
    await signInAs('lena@example.org')
    let answered = false

    const { waiting } = await drizzleDb().transaction(async (tx) => {
      await dbLockUserRowDrizzle(lena.id, tx)
      const waiting = request('lena-waits@example.org').finally(() => {
        answered = true
      })
      // Without the lock the request runs straight through and never waits.
      await until(theMemberLockIsAwaited, 'the request waits for the member lock')
      expect(answered).toBe(false)
      await dbInsertEvent(
        { type: EventType.EMAIL_CHANGE_REQUEST, affectedUserId: lena.id, actingUserId: lena.id },
        tx,
      )
      // Wrapped: a returned promise would be awaited inside the transaction, which then never
      // commits while the request waits for its lock.
      return { waiting }
    })

    expect(await waiting).toMatchObject({ data: null, errors: [ALREADY_SENT] })
    expect(await pendingRow(lena.id)).toBeNull()
  })

  // The refusal is returned out of the transaction, not thrown in it - a throw would roll the
  // release back and leave the address held.
  it('keeps the release of a run-out change although the late veto is refused', async () => {
    const vera = await memberCalled('Vera')
    await signInAs('vera@example.org')
    await expect(request('vera-late@example.org')).resolves.toMatchObject({ errors: undefined })
    const ranOut = await pendingRow(vera.id)
    await ageContactRow(ranOut!.id, 25)

    resetToken()
    await expect(
      mutate({
        mutation: revokeEmailChange,
        variables: { vetoCode: String(ranOut?.changeVetoCode) },
      }),
    ).resolves.toMatchObject({ data: null, errors: [CODE_INVALID] })
    expect((await contactsOf(vera.id)).map((row) => row.email)).toEqual(['vera@example.org'])
  })

  it('borrows the earlier row for a change back, and calling it off leaves the mailed code dead', async () => {
    const bruno = await memberCalled('Bruno')
    // What an earlier change leaves behind: a confirmed address that is no longer in force.
    await drizzleDb()
      .insert(userContactsTable)
      .values({
        userId: bruno.id,
        email: 'bruno-earlier@example.org',
        type: UserContactType.USER_CONTACT_EMAIL,
        emailChecked: true,
        emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
        emailVerificationCode: 4242424242n,
        createdAt: new Date(2000, 0, 1),
      })
    const [earlier] = await contactsOf(bruno.id)
    expect(earlier.email).toBe('bruno-earlier@example.org')
    await signInAs('bruno@example.org')

    await expect(request('bruno-earlier@example.org')).resolves.toMatchObject({
      errors: undefined,
    })
    const borrowed = await pendingRow(bruno.id)
    expect(borrowed?.id).toBe(earlier.id)
    expect(await contactsOf(bruno.id)).toHaveLength(2)

    await mutate({ mutation: cancelEmailChange })
    const [restored] = await contactsOf(bruno.id)
    expect(restored).toMatchObject({
      id: earlier.id,
      emailOptInTypeId: OptInType.EMAIL_OPT_IN_REGISTER,
      changeVetoCode: null,
    })
    expect(restored.emailChecked).toBeTruthy()
    // As a REGISTER row the mailed code would set a password - the release must replace it.
    resetToken()
    await expect(
      mutate({
        mutation: setPassword,
        variables: { code: String(borrowed?.emailVerificationCode), password: 'Bb12345_' },
      }),
    ).resolves.toMatchObject({
      data: null,
      errors: [new GraphQLError('Could not login with emailVerificationCode')],
    })
  })

  // The rights come from `@Authorized` and the roles, and only the assembled server applies them.
  it('starts no change for somebody who is not signed in', async () => {
    await expect(request('somebody@example.org')).resolves.toMatchObject({
      data: null,
      errors: [UNAUTHORIZED],
    })
  })

  it('lets an admin correct a never-confirmed address, and no member', async () => {
    await memberCalled('Mia')
    await signInAs('mia@example.org')
    const correct = () =>
      mutate({
        mutation: adminReplaceUnconfirmedEmail,
        variables: { userId: garrick.id, email: 'garrick@ollivander.org' },
      })
    await expect(correct()).resolves.toMatchObject({ data: null, errors: [UNAUTHORIZED] })

    resetToken()
    await signInAs('peter@lustig.de')
    await expect(correct()).resolves.toMatchObject({
      data: { adminReplaceUnconfirmedEmail: 'garrick@ollivander.org' },
      errors: undefined,
    })
    expect((await contactsOf(garrick.id)).map((row) => row.email)).toEqual([
      'garrick@ollivander.org',
    ])
  })
})
