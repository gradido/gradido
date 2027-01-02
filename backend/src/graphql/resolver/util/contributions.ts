import { ContributionFilterArgs } from '@arg/ContributionFilterArgs'
import { Paginated } from '@arg/Paginated'
import {
  ContributionFilter,
  DbContribution,
  dbSelectContributionsPage,
  dbSelectCreationGroupIdsOfContributions,
} from 'database'
import { FRONTEND_CONTRIBUTIONS_ITEM_ANCHOR_PREFIX } from 'shared'
import { CONFIG } from '@/config'
import { creationGroupFilter } from './findContributions'

// Data protection: the community list forgets. It shows a recent stretch and nothing
// older, so nobody can read a member's deeds back over years, and a decision that was
// settled long ago stops being on permanent display. Only the display forgets — the
// submitter keeps every contribution in their own list, moderation and the ledger keep the
// full record.
//
// Six months rather than three: the shortest sensible window is three, because a
// contribution may be submitted for the current and the two preceding months (see
// getCreationDates), and moderation oversight needs enough cases in view to tell a
// consistent decision from an arbitrary one — a small group may have two in a quarter.
//
// A fixed value on purpose, not a setting in the admin: whoever is being checked must not
// be able to turn down the evidence they are checked by. Changing it is an ordinary
// delivery, which is more visible than a field somebody edits. The number is served to the
// wallet (see CommunityContributionListResult) so the heading above the list cannot claim
// a window that is not the real one.
export const COMMUNITY_WINDOW_MONTHS = 6

// The window runs on the later of submission and decision, never on the date of the deed:
// a contribution may be filed today for an activity three months back, and anchoring on
// the activity would hide it on the day it was submitted. A contribution decided last week
// stays visible however old the deed is.
//
// Month arithmetic rolls over on month ends (31 August minus 6 months lands in early
// March), which shifts the edge of the window by a day or two. Immaterial at this scale.
const communityWindowStart = (): Date => {
  const start = new Date()
  start.setMonth(start.getMonth() - COMMUNITY_WINDOW_MONTHS)
  return start
}

// Group functions: the wallet's own search. It matches the memo and the group,
// never a person. The community list does not carry the submitter at all (see
// loadAllContributions), so there is nothing here to search people by — neither by name
// nor, as always, by e-mail address.
export function walletFilter(
  filter: ContributionFilterArgs | null | undefined,
): Pick<ContributionFilter, 'memo' | 'group'> {
  return filter ? { memo: filter.query?.trim(), group: creationGroupFilter(filter) } : {}
}

/*
 * Load all contributions for the community list
 *
 * Data protection: this list is open to every logged-in member, and it shows deeds
 * including the ones a moderator denied. It therefore carries NO person — the submitter is
 * deliberately not loaded, so the field stays empty even for someone querying the API
 * directly. Each contribution is identified by its number instead; only the person
 * themselves can connect a number to a name, and only if they choose to (their own list
 * shows their numbers). Do not add the user relation back here.
 *
 * @param paginated pagination, see {@link Paginated}
 */
export const loadAllContributions = async (
  paginated: Paginated,
  filter?: ContributionFilterArgs | null,
): Promise<[DbContribution[], number]> => {
  const { order, currentPage, pageSize } = paginated
  const inWindow = { ...walletFilter(filter), filedOrDecidedSince: communityWindowStart() }
  return dbSelectContributionsPage(inWindow, currentPage, pageSize, order)
}

// Which groups have something to show, for the two filter dropdowns in the wallet.
// The dropdown then offers exactly what can be found behind it: a group that has nothing to
// show drops out, and comes back by itself as soon as one of its contributions is filed
// again — no upkeep, and no line saying "nothing here for six months".
//
// One query, not one per group. Now that a group is a link row rather than something read
// out of the memo, "which groups occur here" is a plain join — the earlier version ran a
// COUNT per group, each of them a full scan, on every list render.
//
// ⚠️ This is for the wallet's filters alone. The submission field must go on offering EVERY
// group — a group dropped from there could never be woken up again, because nobody could
// file a contribution for it.
//
// The groups the community list currently has something to show for, within its window.
export async function creationGroupIdsInCommunityWindow(): Promise<Set<number>> {
  return new Set(
    await dbSelectCreationGroupIdsOfContributions({ filedOrDecidedSince: communityWindowStart() }),
  )
}

// The groups the submitter's own "my contributions" list has something to show for: scoped
// to the user and NOT windowed, and it counts their deleted contributions too, because that
// list shows them (ownContributionsPage reads withDeleted).
export async function creationGroupIdsInUserContributions(userId: number): Promise<Set<number>> {
  return new Set(await dbSelectCreationGroupIdsOfContributions({ userId, withDeleted: true }))
}

export const contributionFrontendLink = async (
  contributionId: number,
  _createdAt: Date,
): Promise<string> => {
  // TODO: page is sometimes wrong, use page 1 for now, and fix later with more time at hand
  // simplified, don't account for order by id, so when the nearly impossible case occur that createdAt is the same for two contributions,
  // maybe it is the wrong page
  //const countBefore = await DbContribution.count({
  //  where: { createdAt: MoreThan(createdAt) },
  //})
  // const page = Math.floor(countBefore / DEFAULT_PAGINATION_PAGE_SIZE) + 1
  const anchor = `${FRONTEND_CONTRIBUTIONS_ITEM_ANCHOR_PREFIX}${contributionId}`
  return `${CONFIG.COMMUNITY_URL}/contributions/own-contributions/1#${anchor}`
}
