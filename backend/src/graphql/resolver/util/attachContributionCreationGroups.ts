import { dbSelectContributionCreationGroups } from 'database'
import { CreationGroup } from '@/graphql/model/CreationGroup'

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
// Batched: one query for the whole page.
export async function attachContributionCreationGroups(
  contributions: HasCreationGroups[],
): Promise<void> {
  const links = await dbSelectContributionCreationGroups(contributions.map(({ id }) => id))
  for (const contribution of contributions) {
    contribution.creationGroups = links
      .filter(({ contributionId }) => contributionId === contribution.id)
      .map(({ creationGroup }) => new CreationGroup(creationGroup))
  }
}
