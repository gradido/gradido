import { dbSelectNewestCreationGroupId, dbSelectUserCreationGroups } from 'database'

// Group functions: what to pre-select in the group field when someone submits.
//
// The answer is DERIVED from the member's own history, never stored. Nothing to maintain,
// nothing that can go stale: whoever changes the group they contribute for gets the new one
// from their next submission on.
//
// Wanted is the newest contribution that MADE A STATEMENT. A contribution makes a statement
// when it is linked to a group, or when the group field was used to say "no group" — the
// creation_groups_set_at stamp. Everything in between (old stock that never used the field) says
// nothing and is skipped.
//
// That is one row, and the database finds it (dbSelectNewestCreationGroupStatement): ORDER BY
// ... LIMIT 1 over idx_contributions_user_created. The earlier version loaded the member's
// ENTIRE history into TypeScript and walked it there, which was a full table scan per
// submission form -- contributions had no index on user_id at all.
//
// Deleted contributions count, as they did before: they stay visible to their author in
// "my contributions", so they are still that member's own statement. The query has no
// soft-delete filter, and it must not grow one.
export const suggestCreationGroupForUser = async (userId: number): Promise<number | null> => {
  const statement = await dbSelectNewestCreationGroupId(userId)
  if (statement) {
    // A group -> suggest it. Only the stamp -> the member said "no group" on purpose, and
    // that is honoured rather than reaching further back for an older choice.
    return statement.group ? statement.group.id : null
  }

  // The whole history says nothing: the seeding case ("the fire brigade signs ten people
  // up"). Only then does the personal list's main tag apply, so a member's own choice always
  // outranks what a moderator entered for them.
  const personal = await dbSelectUserCreationGroups(userId)
  return personal[0] ? personal[0].id : null
}
