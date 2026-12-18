// AI-GENERATED — not an architecture reference

import type { Option } from '@/components/ThemedSelect'
import type { Moderator } from '@/data/Moderator.schema'
import { d, t } from '@/i18n'
import { creationGroupOption } from '@/utils/creationGroupLabel'
import type { ListedContribution } from './Contribution.schema'
import type { HandledCreationGroups, NumberedCreationGroup } from './CreationGroup.schema'

/**
 * "Meine Gruppen" (MG1): the token the server reads as the groups the signed-in moderator handles
 * themself, and for one who chose nothing as everything they see.
 */
export const HANDLED_FILTER = '*handled'

/** The states of the tab "open" of the creation page: what the badges count. */
export const OPEN_STATES = ['IN_PROGRESS', 'PENDING']

/** Still being worked on: a moderator can still decide it. */
export const isOpen = ({ contributionStatus }: ListedContribution) =>
  contributionStatus === 'PENDING' || contributionStatus === 'IN_PROGRESS'

/**
 * Where a saved resubmission is offered for the others on the list: only where the list shows one
 * member alone, with more than one open contribution -- nobody else's are ever touched -- and where
 * there is something to spread: a date, or a real save (a removal spreads the clearing).
 */
export const offersBulkResubmission = (
  contributions: ListedContribution[],
  saved: { resubmissionAt: string | null; unchanged: boolean },
) =>
  (saved.resubmissionAt !== null || !saved.unchanged) &&
  new Set(contributions.map(({ userId }) => userId)).size === 1 &&
  contributions.filter(isOpen).length > 1

/** The colour of a contribution's row, by its state. */
export const rowTone = ({ contributionStatus }: ListedContribution) =>
  ({
    PENDING: 'table-primary',
    IN_PROGRESS: 'table-primary',
    CONFIRMED: 'table-success',
    DENIED: 'table-warning',
    DELETED: 'table-danger',
  })[contributionStatus]

export type DetailsState = 'question' | 'note' | 'answer' | 'changed' | 'conversation' | null

/**
 * What is going on with a contribution, for its details button. In progress -- only a question to
 * the member makes it that: the question waits, or a colleague's note on it. Open, and the member
 * had the last word: their answer, or their change, which leaves a history entry. A conversation
 * with nothing waiting in it. Or no conversation at all.
 */
export const detailsState = (contribution: ListedContribution): DetailsState => {
  if (contribution.contributionStatus === 'IN_PROGRESS') {
    return contribution.colleagueNoteOnQuestion ? 'note' : 'question'
  }
  if (
    contribution.contributionStatus === 'PENDING' &&
    contribution.lastMessageByModerator === false
  ) {
    return contribution.lastMessageType === 'HISTORY' ? 'changed' : 'answer'
  }
  return contribution.lastMessageType !== null ? 'conversation' : null
}

const CLOSED: Record<string, { by: string; byOn: string; on: string }> = {
  CONFIRMED: {
    by: 'contribution.confirmedBy',
    byOn: 'contribution.confirmedByOn',
    on: 'contribution.confirmedOn',
  },
  DENIED: {
    by: 'contribution.deniedBy',
    byOn: 'contribution.deniedByOn',
    on: 'contribution.deniedOn',
  },
  DELETED: {
    by: 'contribution.deletedBy',
    byOn: 'contribution.deletedByOn',
    on: 'contribution.deletedOn',
  },
}

// who closed it and when -- the table has no column for the date; when alone where nobody is
// named, as a link closes its contribution or where the closer's name is not known
const closedLine = (contribution: ListedContribution) => {
  const keys = CLOSED[contribution.contributionStatus]
  if (!keys) {
    return ''
  }
  const date = contribution.closedAt ? d(new Date(contribution.closedAt)) : null
  const name = (contribution.closedBy ?? 0) > 0 ? contribution.closedByUserName : null
  if (name) {
    return date ? t(keys.byOn, { name, date }) : t(keys.by, { name })
  }
  return date ? t(keys.on, { date }) : ''
}

/** Who closed, changed and entered a contribution, as a line below its text; '' where nobody. */
export const memoComment = (contribution: ListedContribution) =>
  [
    closedLine(contribution),
    (contribution.updatedBy ?? 0) > 0
      ? t('moderator.memo-modified', { name: contribution.updatedByUserName ?? '' })
      : '',
    (contribution.moderatorId ?? 0) > 0
      ? t('contribution.createdBy', { name: contribution.moderatorUserName ?? '' })
      : '',
  ]
    .filter(Boolean)
    .join(' | ')

/**
 * The choices of the group filter. Whoever sees every group: everything, everything in some group,
 * everything in none -- the two `*…` are tokens the server reserves -- and each group. A moderator
 * scoped to groups: all of theirs, the ungrouped where the scope covers them, and each of theirs;
 * scoped to no group, the ungrouped alone.
 */
export const groupFilterOptions = (
  moderator: Pick<Moderator, 'seesAllCreationGroups' | 'visibleCreationGroups' | 'seesUntagged'>,
  groups: NumberedCreationGroup[],
): Option[] => {
  const untagged = { value: '*untagged', text: t('creationGroupFilter.untagged') }
  const grouped = { value: '*grouped', text: t('creationGroupFilter.grouped') }
  if (moderator.seesAllCreationGroups) {
    return [
      { value: '', text: t('creationGroupFilter.all') },
      grouped,
      untagged,
      ...groups.map(creationGroupOption),
    ]
  }
  if (moderator.visibleCreationGroups.length === 0) {
    return [untagged]
  }
  return [
    grouped,
    ...(moderator.seesUntagged ? [untagged] : []),
    ...groups
      .filter((group) => moderator.visibleCreationGroups.includes(group.tag))
      .map(creationGroupOption),
  ]
}

/**
 * The choices of the group filter of the creation page and of the support's (MG1, MG2);
 * groupFilterOptions stays as it is. A moderator with an assigned scope: its rows, and where it
 * covers groups and what is in no group, "(mit und ohne Gruppe)" before them, the one value showing
 * all they see -- what the start page and the badges count for them; the page opens on it (the
 * support's since SUA-026, the creation's since 01.12.2026, Bernd: "Erst beheben", coderabbit on
 * #4350). Whoever sees every group and chose: "Meine Gruppen" first, the three fixed rows, then the groups
 * ticked alone. Whoever sees every group and chose nothing: the fixed rows and every group, with
 * "(mit und ohne Gruppe)" standing for HANDLED_FILTER, which the server reads as everything for
 * them. So the page opens on HANDLED_FILTER for everyone who sees every group, before the admin
 * knows the choice (another device): the first list is right. The answer changes the words, and
 * whether "(mit und ohne Gruppe)" is "" or HANDLED_FILTER (CreationConfirm follows that).
 */
export const creationGroupFilterOptions = (
  moderator: Pick<Moderator, 'seesAllCreationGroups' | 'visibleCreationGroups' | 'seesUntagged'>,
  groups: NumberedCreationGroup[],
  chosen: HandledCreationGroups | null,
  off = false,
): Option[] => {
  if (!moderator.seesAllCreationGroups) {
    const options = groupFilterOptions(moderator, groups)
    return moderator.seesUntagged && moderator.visibleCreationGroups.length > 0
      ? [{ value: '', text: t('creationGroupFilter.all') }, ...options]
      : options
  }
  const [all, ...fixed] = groupFilterOptions(moderator, [])
  if (off) {
    return [all, ...fixed, ...groups.map(creationGroupOption)]
  }
  return chosen
    ? [
        { value: HANDLED_FILTER, text: t('creationGroupFilter.mine') },
        all,
        ...fixed,
        ...groups.filter(({ id }) => chosen.groupIds.includes(id)).map(creationGroupOption),
      ]
    : [{ ...all, value: HANDLED_FILTER }, ...fixed, ...groups.map(creationGroupOption)]
}

/**
 * A value of the group filter as the server reads it: '' and the `*…` tokens as they are, a single
 * group by its id.
 */
export function creationGroupFilterArguments(value: string) {
  return value === '' || value.startsWith('*')
    ? { creationGroup: value }
    : { creationGroup: '', creationGroupId: Number(value) }
}
