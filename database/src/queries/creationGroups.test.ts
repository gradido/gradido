// AI-GENERATED — not an architecture reference
// ⛔ All of the runner's functions from here, not only `spyOn`: a file that imports from bun:test
// gets none of them as globals (see chatConversations.test.ts).
import { afterAll, beforeAll, describe, expect, it, spyOn } from 'bun:test'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { DBDuplicateEntryError } from '../errorTypes'
import { creationGroupsTable } from '../schemas'
import {
  CREATION_GROUPS_CHANGED_CHANNEL,
  dbInsertCreationGroup,
  dbReplaceUserCreationGroups,
  dbSelectCreationGroupByTag,
  dbSelectCreationGroups,
  dbSelectCreationGroupsByTags,
  dbSelectUserCreationGroups,
  dbUpdateCreationGroup,
  findCreationGroupById,
  findCreationGroupsByIds,
  getCreationGroups,
  invalidateCreationGroups,
} from './creationGroups'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'

const appDB = AppDatabase.getInstance()
let gardenId: number
let beesId: number

beforeAll(async () => {
  await appDB.init()
  await dbDeleteAllRowsExceptMigrations()
  const [garden] = await drizzleDb().insert(creationGroupsTable).values({
    tag: 'Gemeinschaftsgarten',
    tagKey: 'gemeinschaftsgarten',
    name: 'Gemeinschaftsgarten am Bach',
  })
  gardenId = garden.insertId
  const [bees] = await drizzleDb()
    .insert(creationGroupsTable)
    .values({ tag: 'Bienen', tagKey: 'bienen', name: 'Bienenfreunde' })
  beesId = bees.insertId
})
afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})

describe('creationGroups query test', () => {
  it('finds a group by its tag', async () => {
    expect(await dbSelectCreationGroupByTag('Gemeinschaftsgarten')).toMatchObject({
      id: gardenId,
      tag: 'Gemeinschaftsgarten',
      name: 'Gemeinschaftsgarten am Bach',
    })
  })

  it('finds it without regard to case, and answers the tag as it is stored', async () => {
    expect((await dbSelectCreationGroupByTag('gemeinschaftsgarten'))?.tag).toBe(
      'Gemeinschaftsgarten',
    )
  })

  it('answers null for a tag the community has no group for', async () => {
    expect(await dbSelectCreationGroupByTag('Imkerei')).toBeNull()
  })

  it('finds several groups by their tags in one go, and leaves out a tag without a group', async () => {
    const found = await dbSelectCreationGroupsByTags(['BIENEN', 'gemeinschaftsgarten', 'Imkerei'])
    expect(found.map(({ id }) => id).sort((a, b) => a - b)).toEqual(
      [beesId, gardenId].sort((a, b) => a - b),
    )
  })
})

describe('which tags are the same group', () => {
  it('refuses a tag that differs only in case', async () => {
    const result = await dbInsertCreationGroup({ tag: 'BIENEN' })
    expect(result.success).toBe(false)
    expect(!result.success && result.error).toBeInstanceOf(DBDuplicateEntryError)
  })

  it('takes a tag that differs in an accent as a group of its own', async () => {
    expect((await dbInsertCreationGroup({ tag: 'Bär' })).success).toBe(true)
    expect((await dbInsertCreationGroup({ tag: 'Bar' })).success).toBe(true)
    expect((await dbSelectCreationGroupByTag('bar'))?.tag).toBe('Bar')
  })

  it('takes a decomposed letter as the composed one', async () => {
    expect((await dbInsertCreationGroup({ tag: 'Kärnten' })).success).toBe(true)
    const result = await dbInsertCreationGroup({ tag: 'Kärnten'.normalize('NFD') })
    expect(!result.success && result.error).toBeInstanceOf(DBDuplicateEntryError)
  })
})

describe('the cache', () => {
  const beesName = async () => (await getCreationGroups()).find(({ id }) => id === beesId)?.name

  beforeAll(async () => {
    // the cache keeps the groups only once Redis has confirmed the subscription
    await appDB.subscribe(CREATION_GROUPS_CHANGED_CHANNEL, () => undefined)
    await getCreationGroups()
  })

  it('answers every group, and asks the database only once', async () => {
    const byId = (groups: { id: number }[]) => groups.map(({ id }) => id).sort((a, b) => a - b)
    expect(byId(await getCreationGroups())).toEqual(byId(await dbSelectCreationGroups()))
    const asked = spyOn(appDB, 'getDrizzleDataSource')
    try {
      await getCreationGroups()
      expect(asked).not.toHaveBeenCalled()
    } finally {
      asked.mockRestore()
    }
  })

  it('finds a group by its id without asking the database', async () => {
    await getCreationGroups()
    const asked = spyOn(appDB, 'getDrizzleDataSource')
    try {
      expect((await findCreationGroupById(gardenId))?.tag).toBe('Gemeinschaftsgarten')
      expect((await findCreationGroupsByIds([beesId, gardenId])).map(({ id }) => id)).toEqual([
        beesId,
        gardenId,
      ])
      expect(asked).not.toHaveBeenCalled()
    } finally {
      asked.mockRestore()
    }
  })

  it('asks the database for an id it does not know, and only for that one', async () => {
    await getCreationGroups()
    // added past the query functions: no announcement, as when one got lost
    const [unannounced] = await drizzleDb()
      .insert(creationGroupsTable)
      .values({ tag: 'Unangekuendigt', tagKey: 'unangekuendigt' })
    const unknown = unannounced.insertId + 1000
    expect((await findCreationGroupById(unannounced.insertId))?.tag).toBe('Unangekuendigt')
    expect(
      (await findCreationGroupsByIds([gardenId, unannounced.insertId, unknown])).map(
        ({ id }) => id,
      ),
    ).toEqual([gardenId, unannounced.insertId])
    expect(await findCreationGroupById(unknown)).toBeNull()
  })

  it('knows an added group at once', async () => {
    await getCreationGroups()
    await dbInsertCreationGroup({ tag: 'Chor' })
    expect((await getCreationGroups()).map(({ tag }) => tag)).toContain('Chor')
  })

  it('knows a changed group at once', async () => {
    await getCreationGroups()
    await dbUpdateCreationGroup(beesId, { name: 'Imkerei' })
    expect(await beesName()).toBe('Imkerei')
  })

  it('keeps the old row during a transaction, and knows the new one once told of the commit', async () => {
    await dbUpdateCreationGroup(beesId, { name: 'Imkerei' })
    await drizzleDb().transaction(async (tx) => {
      await dbUpdateCreationGroup(beesId, { name: 'Bienenhaus' }, tx)
      expect(await beesName()).toBe('Imkerei')
    })
    invalidateCreationGroups()
    expect(await beesName()).toBe('Bienenhaus')
  })
})

describe("a member's personal list", () => {
  it('answers the groups in the order they were given, and replaces rather than adds', async () => {
    await dbReplaceUserCreationGroups(4711, [beesId, gardenId])
    expect((await dbSelectUserCreationGroups(4711)).map(({ id }) => id)).toEqual([beesId, gardenId])

    await dbReplaceUserCreationGroups(4711, [gardenId])
    expect((await dbSelectUserCreationGroups(4711)).map(({ id }) => id)).toEqual([gardenId])

    await dbReplaceUserCreationGroups(4711, [])
    expect(await dbSelectUserCreationGroups(4711)).toEqual([])
  })
})
