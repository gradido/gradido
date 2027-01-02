import {
  type CreationGroupSelect,
  DrizzleTransaction,
  dbDeleteContributionCreationGroups,
  dbInsertContributionCreationGroups,
  dbUpdateContribution,
  findCreationGroupsByIds,
} from 'database'
import { LogError } from '@/server/LogError'

// Group functions: the CreationGroup rows behind the ids the caller sent.
//
// Kept apart from the writing on purpose, and that is what makes it safe to call first: a
// rejected id leaves the contribution exactly as it was, instead of stripping its groups on
// the way to the error.
//
// `strict` decides what happens to an id without a group. On submission it is false on purpose:
// the field only offers real groups, and a member is not the right person to stop over a stale
// option. Where a MODERATOR moves a contribution, it is true -- dropping the id there would
// empty the group, report success, and take the contribution out of every group queue at once.
export async function resolveContributionCreationGroups(
  creationGroupIds: number[],
  { strict = false }: { strict?: boolean } = {},
): Promise<CreationGroupSelect[]> {
  const wanted = [...new Set(creationGroupIds)]
  const groups = await findCreationGroupsByIds(wanted)
  if (strict && groups.length !== wanted.length) {
    const known = new Set(groups.map(({ id }) => id))
    throw new LogError(
      'Unknown creation group(s)',
      wanted.filter((id) => !known.has(id)).join(', '),
    )
  }
  return groups
}

// Group functions: replace the structured creation groups of an EXISTING contribution.
//
// This also stamps creation_groups_set_at, including when the group is set to "none". That stamp
// is what separates "deliberately no group" from "never said anything", which is the only
// thing the submission pre-fill needs to know.
//
// Only in a transaction: torn off halfway, the contribution would be left without its groups.
export async function replaceContributionCreationGroups(
  contributionId: number,
  groups: Pick<CreationGroupSelect, 'id'>[],
  tx: DrizzleTransaction,
): Promise<void> {
  await dbDeleteContributionCreationGroups(contributionId, tx)
  await dbUpdateContribution(contributionId, { creationGroupsSetAt: new Date() }, tx)
  await dbInsertContributionCreationGroups(
    contributionId,
    groups.map(({ id }) => id),
    tx,
  )
}
