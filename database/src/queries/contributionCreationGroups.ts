// AI-GENERATED — not an architecture reference
import { asc, eq, inArray } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import {
  ContributionCreationGroupInsert,
  CreationGroupSelect,
  contributionCreationGroupsTable,
  creationGroupsTable,
} from '../schemas/drizzle.schema'

/** The groups of these contributions, a row for each link, in the order they were linked. */
export async function dbSelectContributionCreationGroups(
  contributionIds: number[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<{ contributionId: number; creationGroup: CreationGroupSelect }[]> {
  if (contributionIds.length === 0) {
    return []
  }
  return tx
    .select({
      contributionId: contributionCreationGroupsTable.contributionId,
      creationGroup: creationGroupsTable,
    })
    .from(contributionCreationGroupsTable)
    .innerJoin(
      creationGroupsTable,
      eq(creationGroupsTable.id, contributionCreationGroupsTable.creationGroupId),
    )
    .where(inArray(contributionCreationGroupsTable.contributionId, contributionIds))
    .orderBy(asc(contributionCreationGroupsTable.id))
}

/** Links a contribution to these groups; what it is linked to already stays. */
export async function dbInsertContributionCreationGroups(
  contributionId: number,
  creationGroupIds: number[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  if (creationGroupIds.length === 0) {
    return
  }
  await tx
    .insert(contributionCreationGroupsTable)
    .values(creationGroupIds.map((creationGroupId) => ({ contributionId, creationGroupId })))
}

/** Many links in one statement, for the seed. */
export async function dbInsertContributionCreationGroupRows(
  rows: ContributionCreationGroupInsert[],
): Promise<void> {
  if (rows.length === 0) {
    return
  }
  await drizzleDb().insert(contributionCreationGroupsTable).values(rows)
}

/** Takes the contribution out of all its groups. */
export async function dbDeleteContributionCreationGroups(
  contributionId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await tx
    .delete(contributionCreationGroupsTable)
    .where(eq(contributionCreationGroupsTable.contributionId, contributionId))
}
