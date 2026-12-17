import { and, asc, desc, eq, isNotNull, or, sql } from 'drizzle-orm'
import { NativeCreationGroupsQueries } from 'shared-native'
import {
  contributionCreationGroupsTable,
  contributionsTable,
  creationGroupsTable,
  prepared,
} from '..'

/**
 * What the services read about creation groups, at `AppDatabase.getInstance().creationGroups`.
 * With EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeCreationGroupsRepository instead.
 */
export class CreationGroupsRepository {
  /**
   * The group of the member's newest contribution that made a statement about its group: linked to
   * one, or stamped creation_groups_set_at for "no group". Undefined where none did, null where
   * the newest statement is "no group". Deleted contributions count. One row, found over
   * idx_contributions_user_created; a contribution in several groups answers the first by tag.
   */
  async getNewestCreationGroupIdForUser(userId: number): Promise<number | null | undefined> {
    const [row] = await prepared((tx) => {
      const userId = sql.placeholder('userId')
      // sorted by tag in here, for the one row found: in the outer ORDER BY the tag would make the
      // server read and sort all of the member's contributions
      const firstGroupByTag = tx
        .select({ id: creationGroupsTable.id })
        .from(contributionCreationGroupsTable)
        .innerJoin(
          creationGroupsTable,
          eq(creationGroupsTable.id, contributionCreationGroupsTable.creationGroupId),
        )
        .where(eq(contributionCreationGroupsTable.contributionId, contributionsTable.id))
        .orderBy(asc(creationGroupsTable.tag))
        .limit(1)
      return tx
        .select({ id: sql<number | null>`${firstGroupByTag}` })
        .from(contributionsTable)
        .leftJoin(
          contributionCreationGroupsTable,
          eq(contributionCreationGroupsTable.contributionId, contributionsTable.id),
        )
        .where(
          and(
            eq(contributionsTable.userId, userId),
            or(
              isNotNull(contributionsTable.creationGroupsSetAt),
              isNotNull(contributionCreationGroupsTable.id),
            ),
          ),
        )
        .orderBy(desc(contributionsTable.createdAt), desc(contributionsTable.id))
        .limit(1)
    }).execute({ userId })
    return row?.id
  }
}

/** CreationGroupsRepository with its reads in C++, on libuv's thread pool. */
export class NativeCreationGroupsRepository extends CreationGroupsRepository {
  constructor(private readonly native: NativeCreationGroupsQueries) {
    super()
  }

  override getNewestCreationGroupIdForUser(userId: number): Promise<number | null | undefined> {
    return this.native.newestCreationGroupIdForUser(userId)
  }
}
