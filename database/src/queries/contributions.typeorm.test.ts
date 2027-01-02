// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { GradidoUnit } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { contributionsTable, usersTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { dbInsertContributions } from './contributions'
import { dbLockContributionWithUser } from './contributions.typeorm'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'

const db = AppDatabase.getInstance()
const MEMO = 'Beete im Gemeinschaftsgarten gejätet'
let id: number

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
})
beforeEach(async () => {
  await drizzleDb().delete(contributionsTable)
  ;[id] = await dbInsertContributions([
    { userId: 201, memo: MEMO, amount: new GradidoUnit(400000n), contributionDate: new Date() },
  ])
})
afterAll(async () => {
  await drizzleDb().delete(contributionsTable)
  await db.destroy()
})

describe('dbLockContributionWithUser', () => {
  it('returns the member with their address, and leaves their row free', async () => {
    await createCommunity(false)
    const bibi = await userFactory(bibiBloxberg)
    await drizzleDb()
      .update(contributionsTable)
      .set({ userId: bibi.id })
      .where(eq(contributionsTable.id, id))

    await db.getDataSource().transaction(async (manager) => {
      const contribution = await dbLockContributionWithUser(id, manager)
      expect(contribution).toMatchObject({
        id,
        user: { id: bibi.id, emailContact: { email: bibiBloxberg.email } },
      })
      // refused at once where a row is held, instead of waiting for it
      const free = drizzleDb()
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, bibi.id))
        .for('update', { noWait: true })
      expect(await free).toEqual([{ id: bibi.id }])
      const held = drizzleDb()
        .select({ id: contributionsTable.id })
        .from(contributionsTable)
        .where(eq(contributionsTable.id, id))
        .for('update', { noWait: true })
      await expect(held.execute()).rejects.toThrow()
    })
  })

  it('returns null for one that was never there', async () => {
    const none = db
      .getDataSource()
      .transaction((manager) => dbLockContributionWithUser(id + 1, manager))
    expect(await none).toBeNull()
  })
})
