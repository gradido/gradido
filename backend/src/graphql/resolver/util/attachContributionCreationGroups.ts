import {
  ContributionCreationGroup as DbContributionCreationGroup,
  findCreationGroupsByIds,
} from 'database'
import { In } from 'typeorm'
import { CreationGroup } from '@/graphql/model/CreationGroup'
import { creationGroupsByContribution } from './creationGroupsByContribution'

// Everything this needs of a contribution. Typed structurally rather than as the
// Contribution model so callers that only care about the group can hand over the two
// columns instead of building a half-filled model. The Contribution model satisfies it.
export interface HasCreationGroups {
  id: number
  creationGroups: CreationGroup[]
}

// Group functions: fill in the groups a contribution belongs to, for display.
// A contribution belongs to the groups it is linked to — nothing else. A "#word" in a memo
// is ordinary text; the inline convention that predates the group field is adopted into
// real links per group, from the admin.
// Batched: one query for the links of the whole page, the groups come from the cache; only a
// group the cache does not know yet is asked for.
export async function attachContributionCreationGroups(
  contributions: HasCreationGroups[],
): Promise<void> {
  if (contributions.length === 0) {
    return
  }
  const links = await DbContributionCreationGroup.find({
    where: { contributionId: In(contributions.map((contribution) => contribution.id)) },
  })
  if (links.length === 0) {
    for (const contribution of contributions) {
      contribution.creationGroups = []
    }
    return
  }
  const structured = creationGroupsByContribution(
    links,
    await findCreationGroupsByIds([...new Set(links.map((link) => link.creationGroupId))]),
  )

  for (const contribution of contributions) {
    contribution.creationGroups = (structured.get(contribution.id) ?? []).map(
      (tag) => new CreationGroup(tag),
    )
  }
}
