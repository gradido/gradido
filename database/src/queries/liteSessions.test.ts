// AI-GENERATED — not an architecture reference
import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { DbUser } from '../data'
import { liteSessionsTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactoryDrizzle } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { peterLustig } from '../seeds/users/peter-lustig'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import {
  dbEndLiteSession,
  dbEndLiteSessionsOf,
  dbFindLiteSession,
  dbStartLiteSession,
  dbTouchLiteSession,
} from './liteSessions'

const appDB = AppDatabase.getInstance()
let db: MySql2Database
let me: DbUser
let somebodyElse: DbUser

const hash = (token: string) => createHash('sha256').update(token).digest()
const PHONE = hash('phone')
const LAPTOP = hash('laptop')
const THEIRS = hash('theirs')
const LONG_AGO = new Date('2026-01-01T00:00:00.000Z')
const LATELY = new Date('2026-11-01T00:00:00.000Z')
const NOW = new Date('2026-12-01T00:00:00.000Z')

const lastUsed = (lastUsedAt: Date, tokenHash: Buffer) =>
  db.update(liteSessionsTable).set({ lastUsedAt }).where(eq(liteSessionsTable.tokenHash, tokenHash))
const owners = async () =>
  (await db.select().from(liteSessionsTable)).map((row) => row.userId).sort((a, b) => a - b)

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await dbDeleteAllRowsExceptMigrations()
  await createCommunity(false)
  me = await userFactoryDrizzle(bibiBloxberg)
  somebodyElse = await userFactoryDrizzle(peterLustig)
})
afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})
afterEach(async () => {
  await db.delete(liteSessionsTable)
})

describe('liteSessions query test', () => {
  it('finds the sign-in of a token with its member, and nothing for another token', async () => {
    await dbStartLiteSession(me.id, PHONE, LATELY)
    const found = await dbFindLiteSession(PHONE, LATELY)
    expect(found.success && [found.value.userId, found.value.gradidoId]).toEqual([
      me.id,
      me.gradidoId,
    ])
    expect((await dbFindLiteSession(LAPTOP, LATELY)).success).toBe(false)
  })

  it('finds no sign-in that was not used since the day asked about', async () => {
    await dbStartLiteSession(me.id, PHONE, LONG_AGO)
    await lastUsed(LONG_AGO, PHONE)
    expect((await dbFindLiteSession(PHONE, LATELY)).success).toBe(false)
  })

  it('finds a sign-in again once it was used', async () => {
    await dbStartLiteSession(me.id, PHONE, LONG_AGO)
    await lastUsed(LONG_AGO, PHONE)
    const found = await dbFindLiteSession(PHONE, LONG_AGO)
    await dbTouchLiteSession(found.success ? found.value.id : 0, NOW)
    const again = await dbFindLiteSession(PHONE, LATELY)
    expect(again.success && again.value.lastUsedAt).toEqual(NOW)
  })

  it('clears the sign-ins of the member that ran out when a new one starts, and no others', async () => {
    await dbStartLiteSession(me.id, PHONE, LONG_AGO)
    await dbStartLiteSession(somebodyElse.id, THEIRS, LONG_AGO)
    await lastUsed(LONG_AGO, PHONE)
    await lastUsed(LONG_AGO, THEIRS)
    await dbStartLiteSession(me.id, LAPTOP, LATELY)
    expect((await dbFindLiteSession(PHONE, LONG_AGO)).success).toBe(false)
    expect((await dbFindLiteSession(LAPTOP, LATELY)).success).toBe(true)
    expect((await dbFindLiteSession(THEIRS, LONG_AGO)).success).toBe(true)
  })

  it('ends the sign-in of one device only, and only for its member', async () => {
    await dbStartLiteSession(me.id, PHONE, LATELY)
    await dbStartLiteSession(me.id, LAPTOP, LATELY)
    await dbEndLiteSession(somebodyElse.id, PHONE)
    expect((await dbFindLiteSession(PHONE, LATELY)).success).toBe(true)
    await dbEndLiteSession(me.id, PHONE)
    expect((await dbFindLiteSession(PHONE, LATELY)).success).toBe(false)
    expect((await dbFindLiteSession(LAPTOP, LATELY)).success).toBe(true)
  })

  it('ends the sign-ins of every device of the member, and no others', async () => {
    await dbStartLiteSession(me.id, PHONE, LATELY)
    await dbStartLiteSession(me.id, LAPTOP, LATELY)
    await dbStartLiteSession(somebodyElse.id, THEIRS, LATELY)
    await dbEndLiteSessionsOf(me.id)
    expect(await owners()).toEqual([somebodyElse.id])
  })

  // the password's write and the end of the sign-ins land together: where the password's
  // transaction falls through, the sign-ins are still there
  it('ends them within the transaction it is handed, and not where that falls through', async () => {
    await dbStartLiteSession(me.id, PHONE, LATELY)
    await expect(
      drizzleDb().transaction(async (tx) => {
        await dbEndLiteSessionsOf(me.id, tx)
        throw new Error('the password was not written')
      }),
    ).rejects.toThrow('the password was not written')
    expect(await owners()).toEqual([me.id])
  })
})
