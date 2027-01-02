// AI-GENERATED — not an architecture reference
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { creaSupportRulesTable } from '../schemas/drizzle.schema'
import { dbInsertCreaSupportRules, dbSelectNewestCreaSupportRules } from './creaSupportRules'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'

const appDB = AppDatabase.getInstance()

beforeAll(async () => {
  await appDB.init()
  await dbDeleteAllRowsExceptMigrations()
})
afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})

describe('creaSupportRules query test', () => {
  let first: number

  it('answers undefined while no rules were ever saved', async () => {
    expect(await dbSelectNewestCreaSupportRules()).toBeUndefined()
  })

  it('reads the newest rules back, also where who saved them is gone', async () => {
    expect(await dbInsertCreaSupportRules({ text: 'Erst', basedOn: 0, createdBy: 7 })).toEqual({
      success: true,
    })
    first = (await dbSelectNewestCreaSupportRules())?.id ?? 0
    await dbInsertCreaSupportRules({ text: 'Dann 🌱', basedOn: first, createdBy: 7 })
    expect(await dbSelectNewestCreaSupportRules()).toMatchObject({
      text: 'Dann 🌱',
      createdByAlias: null,
    })
  })

  it('refuses a second save from the same text, and keeps the one that is there', async () => {
    const stale = await dbInsertCreaSupportRules({ text: 'Zu spät', basedOn: first, createdBy: 8 })
    expect(stale.success).toBe(false)
    expect(await dbSelectNewestCreaSupportRules()).toMatchObject({ text: 'Dann 🌱' })
  })

  it('keeps every text that was ever saved', async () => {
    expect(await drizzleDb().select().from(creaSupportRulesTable)).toHaveLength(2)
  })
})
