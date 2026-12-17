import { and, desc, eq, isNotNull, or, sql } from 'drizzle-orm'
import { contributionCreationGroupsTable, contributionsTable, prepared } from '..'

export class CreationGroupsRepository {
  /**
   * The member's newest contribution that made a statement about its group: linked to one, or
   * stamped creation_groups_set_at for "no group". Null where none did; `group: null` where the
   * newest statement is "no group". Deleted contributions count. One row, found over
   * idx_contributions_user_created; a contribution in several groups answers the first by tag.
   */
  async getNewestCreationGroupIdForUser(userId: number): Promise<number | null> {
    const [row] = await prepared((tx) => {
      const userId = sql.placeholder('userId')
      return tx
        .select({ id: contributionCreationGroupsTable.creationGroupId })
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
    return row?.id ?? null
  }
}
