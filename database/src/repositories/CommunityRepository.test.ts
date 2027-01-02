// AI-GENERATED — not an architecture reference
import { FEDERATION_AUTHENTICATION_TIMEOUT_MS } from 'shared'
import { hasNativeMysql, NativeCommunityQueries, NativeDatabase } from 'shared-native'
import { AppDatabase } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { CommunitiesSelect } from '../schemas'
import { createCommunity } from '../seeds/community'
import { CommunityRepository, NativeCommunityRepository } from './CommunityRepository'

const db = AppDatabase.getInstance()
let native: NativeDatabase | undefined

// far enough from the limit for a slow machine
const justReachable = new Date(Date.now() - FEDERATION_AUTHENTICATION_TIMEOUT_MS + 60_000)
const justUnreachable = new Date(Date.now() - FEDERATION_AUTHENTICATION_TIMEOUT_MS - 1)
const now = new Date()

let full: CommunitiesSelect
let sparse: CommunitiesSelect

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  // inserted against the order of the names
  full = await createCommunity(true, {
    name: 'Österreich 🌱',
    hieroTopicId: '0.0.4711',
    verifiedAt: now,
  })
  // NULL wherever a column allows it
  sparse = await createCommunity(true, {
    name: 'Aachen',
    description: null,
    creationDate: null,
    verifiedAt: justReachable,
  })
  await createCommunity(true, { name: 'too long ago', verifiedAt: justUnreachable })
  await createCommunity(true, { name: 'never verified' })
  await createCommunity(true, { name: 'no handshake', authenticatedAt: null, verifiedAt: now })
  await createCommunity(false, { authenticatedAt: now, verifiedAt: now })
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
          () =>
            new NativeCommunityRepository(
              new NativeCommunityQueries(native!, FEDERATION_AUTHENTICATION_TIMEOUT_MS),
            ),
        ] as const,
      ]
    : []),
] as const)('CommunityRepository, %s', (_, make) => {
  it('answers the reachable foreign communities by name, with the fields shown only', async () => {
    expect(await make().reachableForeignCommunities()).toStrictEqual(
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
})
