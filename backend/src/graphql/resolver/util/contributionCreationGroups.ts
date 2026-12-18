import {
  type CreationGroupSelect,
  Contribution as DbContribution,
  ContributionCreationGroup as DbContributionCreationGroup,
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
export const resolveContributionCreationGroups = async (
  creationGroupIds: number[],
  { strict = false }: { strict?: boolean } = {},
): Promise<CreationGroupSelect[]> => {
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

// Link a contribution to the groups it belongs to. Writes only -- nothing is cleared first,
// so this alone is right for a row that was just inserted and cannot have links yet. To
// REPLACE the list of an existing contribution, use setContributionCreationGroups.
//
// ⚠️ Whoever calls this instead of setContributionCreationGroups also owes the
// creation_groups_set_at stamp; on a fresh row that belongs on the entity, before the insert.
export const linkContributionCreationGroups = async (
  contributionId: number,
  groups: Pick<CreationGroupSelect, 'id'>[],
): Promise<void> => {
  if (groups.length === 0) {
    return
  }
  await DbContributionCreationGroup.save(
    groups.map((group) => {
      const link = DbContributionCreationGroup.create()
      link.contributionId = contributionId
      link.creationGroupId = group.id
      return link
    }),
  )
}

// Group functions: replace the structured creation groups of an EXISTING contribution.
//
// This also stamps creation_groups_set_at, including when the group is set to "none". That stamp
// is what separates "deliberately no group" from "never said anything", which is the only
// thing the submission pre-fill needs to know.
export const setContributionCreationGroups = async (
  contributionId: number,
  creationGroupIds: number[],
  { strict = false }: { strict?: boolean } = {},
): Promise<void> => {
  const groups = await resolveContributionCreationGroups(creationGroupIds, { strict })
  await DbContributionCreationGroup.delete({ contributionId })
  await DbContribution.update({ id: contributionId }, { creationGroupsSetAt: new Date() })
  await linkContributionCreationGroups(contributionId, groups)
}
