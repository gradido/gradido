// AI-GENERATED — not an architecture reference
import { hasNativeMysql, NativeCommunityQueries, NativeDatabase } from 'shared-native'
import { AppDatabase } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { CommunitiesSelect } from '../schemas'
import { createCommunity } from '../seeds/community'
import { CommunityRepository, NativeCommunityRepository } from './CommunityRepository'

const db = AppDatabase.getInstance()
let native: NativeDatabase | undefined

const VERIFIED_SINCE = new Date('2026-01-02T12:00:00.500Z')
const LATER = new Date('2026-01-02T12:00:01.250Z')

let full: CommunitiesSelect
let sparse: CommunitiesSelect

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  // inserted against the order of the names
  full = await createCommunity(true, {
    name: 'Österreich 🌱',
    hieroTopicId: '0.0.4711',
    verifiedAt: LATER,
  })
  // verified in the very millisecond asked for, and NULL wherever a column allows it
  sparse = await createCommunity(true, {
    name: 'Aachen',
    description: null,
    creationDate: null,
    verifiedAt: VERIFIED_SINCE,
  })
  await createCommunity(true, {
    name: 'a millisecond too early',
    verifiedAt: new Date(VERIFIED_SINCE.getTime() - 1),
  })
  await createCommunity(true, { name: 'never verified' })
  await createCommunity(true, { name: 'no handshake', authenticatedAt: null, verifiedAt: LATER })
  await createCommunity(false, { authenticatedAt: LATER, verifiedAt: LATER })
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
  ['drizzle', () => new CommunityRepository()],
  ...(hasNativeMysql
    ? [
        [
          'native',
          () => new NativeCommunityRepository(new NativeCommunityQueries(native!)),
        ] as const,
      ]
    : []),
] as const)('CommunityRepository, %s', (_, make) => {
  it('answers the reachable foreign communities by name, with the fields shown only', async () => {
    expect(await make().reachableForeignCommunities(VERIFIED_SINCE)).toStrictEqual(
      [sparse, full].map((community) => ({
        id: community.id,
        foreign: true,
        name: community.name,
        description: community.description,
        url: community.url,
        creationDate: community.creationDate,
        communityUuid: community.communityUuid,
        authenticatedAt: community.authenticatedAt,
        hieroTopicId: community.hieroTopicId,
        verifiedAt: community.verifiedAt,
      })),
    )
  })

  it('answers an empty list where none was verified since', async () => {
    const afterAllOfThem = new Date(LATER.getTime() + 1)
    expect(await make().reachableForeignCommunities(afterAllOfThem)).toEqual([])
  })
})
