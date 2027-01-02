import { Paginated } from '@arg/Paginated'
import { SearchContributionsFilterArgs } from '@arg/SearchContributionsFilterArgs'
import {
  ContributionFilter,
  DbContribution,
  dbCountContributions,
  dbSelectContributionsPage,
  dbSelectContributionsPageWithUser,
  dbSelectContributionsPageWithUserAndMessages,
  SupportTicketScope,
} from 'database'
import { searchWords } from 'shared'

import type { HandledCreationGroups } from '@/data/HandledCreationGroups.schema'
import { LogError } from '@/server/LogError'

// The one token that stands for "belongs to no group". Used by the moderator scope and by
// the group filter, so both mean exactly the same set of contributions.
export const UNTAGGED_FILTER = '*untagged'

// Its complement, offered by the group filter only: everything that does belong to some
// group. "all" (the empty filter) plus these two cover every contribution exactly once.
export const GROUPED_FILTER = '*grouped'

// "Meine Gruppen" (MG1): the groups the signed-in moderator handles themself, as the admin's start
// page and creation page ask for them. What it stands for the resolver decides
// (handledCreationGroupsOf): the choice of one who sees every group; for everybody else nothing
// beyond what they see, so it is a valid filter for every role.
export const HANDLED_FILTER = '*handled'

// Parse a moderator's stored scope (JSON text on user_roles.visible_creation_groups) into a
// string array. null (= no restriction) for empty/invalid input.
export const parseModeratorScope = (raw: string | null | undefined): string[] | null => {
  if (!raw) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return null
    }
    return parsed.filter((entry): entry is string => typeof entry === 'string')
  } catch {
    return null
  }
}

// A single group filter, as picked from the dropdown in the admin or in the wallet: one group by
// its id, or one of two reserved tokens -- '*untagged' selects the contributions no group
// moderator is looking after, '*grouped' their complement. Null where nothing is filtered.
export function creationGroupFilter({
  creationGroup,
  creationGroupId,
}: {
  creationGroup?: string | null
  creationGroupId?: number | null
}): ContributionFilter['group'] {
  if (creationGroupId) {
    return creationGroupId
  }
  if (creationGroup === UNTAGGED_FILTER) {
    return 'UNGROUPED'
  }
  if (creationGroup === GROUPED_FILTER) {
    return 'GROUPED'
  }
  if (creationGroup) {
    throw new LogError('Unknown creation group filter', creationGroup)
  }
  return null
}

/** The moderation's list, deleted contributions among it: a page, and how many there are in all. */
export async function findContributions(
  { pageSize, currentPage, order }: Paginated,
  filter: SearchContributionsFilterArgs,
  relations: { user: boolean; messages: boolean },
  countOnly = false,
  scope?: SupportTicketScope,
  // what HANDLED_FILTER stands for in this request, null for no restriction
  handled: HandledCreationGroups | null = null,
): Promise<[DbContribution[], number]> {
  const now = new Date()
  const narrowed: ContributionFilter = {
    withDeleted: true,
    statuses: filter.statusFilter,
    userId: filter.userId,
    hideResubmissionsAfter: filter.hideResubmission ? now : null,
    onlyResubmissionsAfter: filter.onlyResubmission ? now : null,
    // Every word of the text has to turn up somewhere in the row, in any order, so that "Michael
    // Müller" finds "Michael E." "Müller". One word may sit in the name and the next in the memo.
    words: searchWords(filter.query ?? ''),
    // ⛔ "Meine Gruppen" before the general filter, which refuses a token it does not know.
    group: filter.creationGroup === HANDLED_FILTER ? handled : creationGroupFilter(filter),
    scope,
  }
  if (countOnly) {
    return [[], await dbCountContributions(narrowed)]
  }
  if (relations.messages) {
    return dbSelectContributionsPageWithUserAndMessages(narrowed, currentPage, pageSize, order)
  }
  const selectPage = relations.user ? dbSelectContributionsPageWithUser : dbSelectContributionsPage
  return selectPage(narrowed, currentPage, pageSize, order)
}
