import {
  ContributionCreationGroup as DbContributionCreationGroup,
  findCreationGroupsByIds,
} from 'database'
import { EntityManager, In } from 'typeorm'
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
// is ordinary text.
// Batched: one query for the links of the whole page, the groups come from the cache; only a
// group the cache does not know yet is asked for.
// Inside a transaction with its `manager`: the links would otherwise take a second connection of
// the same pool while the first is held, and enough requests at once would wait for each other.
export async function attachContributionCreationGroups(
  contributions: HasCreationGroups[],
  manager: EntityManager = DbContributionCreationGroup.getRepository().manager,
): Promise<void> {
  if (contributions.length === 0) {
    return
  }
  const links = await manager.find(DbContributionCreationGroup, {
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
