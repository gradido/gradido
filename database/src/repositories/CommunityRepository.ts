// AI-GENERATED — not an architecture reference
import { and, asc, eq, gte, isNotNull, sql } from 'drizzle-orm'
import { FEDERATION_AUTHENTICATION_TIMEOUT_MS, Uuid } from 'shared'
import { NativeCommunityQueries } from 'shared-native'
import { prepared } from '..'
import { CommunitiesSelect, communitiesTable } from '../schemas/drizzle.schema'

/** What is shown of a community: the Community the backend's GraphQL answers with. */
export type CommunityView = Pick<
  CommunitiesSelect,
  | 'id'
  | 'foreign'
  | 'name'
  | 'description'
  | 'url'
  | 'creationDate'
  | 'communityUuid'
  | 'authenticatedAt'
  | 'hieroTopicId'
>

export type VerifiedCommunityView = CommunityView & Pick<CommunitiesSelect, 'verifiedAt'>

/**
 * What the services read about communities, at `AppDatabase.getInstance().communities`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeCommunityRepository instead.
 */
export class CommunityRepository {
  /**
   * Every foreign community through the handshake that answered its community infos correctly
   * within FEDERATION_AUTHENTICATION_TIMEOUT_MS, by name. Uncached, see
   * dbSelectReachableCommunities.
   */
  async reachableForeignCommunities(): Promise<VerifiedCommunityView[]> {
    return await prepared((tx) =>
      tx
        .select({
          id: communitiesTable.id,
          foreign: communitiesTable.foreign,
          name: communitiesTable.name,
          description: communitiesTable.description,
          url: communitiesTable.url,
          creationDate: communitiesTable.creationDate,
          communityUuid: communitiesTable.communityUuid,
          authenticatedAt: communitiesTable.authenticatedAt,
          hieroTopicId: communitiesTable.hieroTopicId,
          verifiedAt: communitiesTable.verifiedAt,
        })
        .from(communitiesTable)
        .where(
          and(
            eq(communitiesTable.foreign, true),
            isNotNull(communitiesTable.authenticatedAt),
            // the database's clock, in UTC as the column: the query takes no argument
            gte(
              communitiesTable.verifiedAt,
              sql`utc_timestamp(3) - interval ${FEDERATION_AUTHENTICATION_TIMEOUT_MS / 1000} second`,
            ),
          ),
        )
        .orderBy(asc(communitiesTable.name)),
    ).execute()
  }
}

/** CommunityRepository with its reads in C++, on libuv's thread pool. */
export class NativeCommunityRepository extends CommunityRepository {
  constructor(private readonly native: NativeCommunityQueries) {
    super()
  }

  override async reachableForeignCommunities(): Promise<VerifiedCommunityView[]> {
    const rows = await this.native.reachableForeign()
    return rows.map((row) => ({ ...row, communityUuid: Uuid.fromBytes(row.communityUuid) }))
  }
}
