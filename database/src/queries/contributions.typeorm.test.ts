// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { GradidoUnit } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { ContributionStatus } from '../enum/ContributionStatus'
import { contributionsTable, usersTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { dbInsertContributions } from './contributions'
import { dbLockContribution, dbLockContributionWithUser } from './contributions.typeorm'
import {
  dbDeleteAllRowsExceptMigrations,
  dbWaitUntilRowLockAwaited,
} from './informationSchemaTables'

const db = AppDatabase.getInstance()
const MEMO = 'Beete im Gemeinschaftsgarten gejätet'
let id: number

const locked = (contributionId: number) =>
  db.getDataSource().transaction((manager) => dbLockContribution(contributionId, manager))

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

describe('dbLockContribution', () => {
  it('returns the contribution, and null for one that is deleted or was never there', async () => {
    expect(await locked(id)).toMatchObject({ id, memo: MEMO })
    expect(await locked(id + 1)).toBeNull()
    await drizzleDb()
      .update(contributionsTable)
      .set({ deletedAt: new Date() })
      .where(eq(contributionsTable.id, id))
    expect(await locked(id)).toBeNull()
  })

  it('waits for the one who holds the row, and returns what that one wrote', async () => {
    const { waiting } = await drizzleDb().transaction(async (tx) => {
      const row = eq(contributionsTable.id, id)
      await tx.select().from(contributionsTable).where(row).for('update')
      const waiting = locked(id)
      await dbWaitUntilRowLockAwaited('contributions')
      await tx.update(contributionsTable).set({ status: ContributionStatus.CONFIRMED }).where(row)
      // wrapped: returned bare it would be awaited in here, before the commit it waits for
      return { waiting }
    })
    expect(await waiting).toMatchObject({ id, contributionStatus: ContributionStatus.CONFIRMED })
  })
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
