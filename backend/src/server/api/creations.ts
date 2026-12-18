// AI-GENERATED — not an architecture reference
import { getCreationGroups } from 'database'
import { ContributionFormResult, CreationGroupChoiceResult, TimezoneParameter } from 'shared'
import { suggestedCreationGroupOf } from '@/graphql/resolver/UserCreationGroupResolver'
import { getOpenCreations } from '@/graphql/resolver/util/creations'

/**
 * GET /api/creation-group-choice: every group and the one a group field starts with, as the
 * GraphQL queries `creationGroups` and `suggestedCreationGroup`.
 */
export async function creationGroupChoice({
  id,
}: {
  id: number
}): Promise<CreationGroupChoiceResult> {
  const [creationGroups, suggestedCreationGroup] = await Promise.all([
    getCreationGroups(),
    suggestedCreationGroupOf(id),
  ])
  return { creationGroups, suggestedCreationGroup }
}

/** GET /api/contribution-form: what is open, and the group field of a new contribution. */
export async function contributionForm(
  member: { id: number },
  timezone: TimezoneParameter,
): Promise<ContributionFormResult> {
  const [open, choice] = await Promise.all([
    getOpenCreations(member.id, timezone.timezoneOffset),
    creationGroupChoice(member),
  ])
  return { openCreations: open, ...choice }
}
