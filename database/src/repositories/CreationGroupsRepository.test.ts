// AI-GENERATED — not an architecture reference
import { GradidoUnit } from 'shared'
import { hasNativeMysql, NativeCreationGroupsQueries, NativeDatabase } from 'shared-native'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import {
  ContributionsInsert,
  contributionCreationGroupsTable,
  contributionsTable,
  creationGroupsTable,
} from '../schemas'
import {
  CreationGroupsRepository,
  NativeCreationGroupsRepository,
} from './CreationGroupsRepository'

const db = AppDatabase.getInstance()
let native: NativeDatabase | undefined

// the ids run against the order of the tags
const HEXEN = 1
const FEUERWEHR = 2
const CHOR = 3

const day = (n: number) => new Date(Date.UTC(2026, 0, n))

async function contribute(
  userId: number,
  createdAt: Date,
  groupIds: number[],
  extra: Partial<ContributionsInsert> = {},
): Promise<void> {
  const [{ insertId: contributionId }] = await drizzleDb()
    .insert(contributionsTable)
    .values({
      userId,
      createdAt,
      contributionDate: createdAt,
      amount: GradidoUnit.fromNumber(20),
      memo: 'Ich habe im Garten geholfen',
      ...extra,
    })
  if (groupIds.length > 0) {
    await drizzleDb()
      .insert(contributionCreationGroupsTable)
      .values(groupIds.map((creationGroupId) => ({ contributionId, creationGroupId })))
  }
}

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  await drizzleDb()
    .insert(creationGroupsTable)
    .values([
      { id: HEXEN, tag: 'hexen', tagKey: 'hexen', name: 'Hexen' },
      { id: FEUERWEHR, tag: 'feuerwehr', tagKey: 'feuerwehr', name: 'Feuerwehr' },
      { id: CHOR, tag: 'chor', tagKey: 'chor', name: 'Chor' },
    ])
  // 1: the older choice was filed last, then a contribution that says nothing
  await contribute(1, day(2), [CHOR])
  await contribute(1, day(1), [FEUERWEHR])
  await contribute(1, day(3), [])
  // 2: "no group" after a group
  await contribute(2, day(1), [CHOR])
  await contribute(2, day(2), [], { creationGroupsSetAt: day(2) })
  // 3: says nothing at all
  await contribute(3, day(1), [])
  // 4: several groups, linked against the order of their ids and of their tags
  await contribute(4, day(1), [FEUERWEHR, CHOR, HEXEN], { creationGroupsSetAt: day(1) })
  // 5: the newest one is deleted
  await contribute(5, day(1), [CHOR])
  await contribute(5, day(2), [HEXEN], { deletedAt: day(3) })
  // 6: two in the same second
  await contribute(6, day(1), [CHOR])
  await contribute(6, day(1), [HEXEN])
  native = hasNativeMysql
    ? new NativeDatabase({
        host: CONFIG.DB_HOST,
        port: CONFIG.DB_PORT,
        user: CONFIG.DB_USER,
        password: CONFIG.DB_PASSWORD,
        database: CONFIG.DB_DATABASE,
      })
    : undefined
})

afterAll(async () => {
  native?.close()
  await db.destroy()
})

describe.each([
  ['drizzle', () => new CreationGroupsRepository()],
  ...(hasNativeMysql
    ? [
        [
          'native',
          () => new NativeCreationGroupsRepository(new NativeCreationGroupsQueries(native!)),
        ] as const,
      ]
    : []),
] as const)('CreationGroupsRepository, %s', (_, make) => {
  it.each([
    ['the newest choice, past a contribution that says nothing', 1, CHOR],
    ['null where the newest statement is "no group"', 2, null],
    ['undefined where no contribution made a statement', 3, undefined],
    ['undefined for a member without contributions', 4711, undefined],
    ['the first linked of several groups', 4, FEUERWEHR],
    ['the group of a deleted contribution', 5, HEXEN],
    ['the one filed last of two from the same second', 6, HEXEN],
  ])('answers %s', async (_, userId, expected) => {
    expect(await make().getNewestCreationGroupIdForUser(userId)).toBe(expected)
  })
})
