// AI-GENERATED — not an architecture reference
import { memoBeginsWithLine } from 'shared/browser'
import type { Community, MemberLink } from '@/schema'

const DAY_MS = 24 * 60 * 60 * 1000

/** What a member's link is to whoever opened it; `memberId`: theirs, where they are signed in. */
export type RedeemState = 'deleted' | 'accepted' | 'expired' | 'own' | 'member' | 'guest'

export function redeemState(
  link: MemberLink,
  memberId: string | undefined,
  now: Date,
): RedeemState {
  if (link.deletedAt) {
    return 'deleted'
  }
  // accepted comes before run out: a thank-you somebody took stays a taken one after its last day
  if (link.redeemedAt) {
    return 'accepted'
  }
  if (link.validUntil < now) {
    return 'expired'
  }
  if (!memberId) {
    return 'guest'
  }
  return link.senderUser.gradidoID === memberId ? 'own' : 'member'
}

/**
 * The first line of a greeting and, apart from it, the words. Where the memo does not begin with
 * the line, the memo stands whole and no line above it.
 */
export function greetingParts(memo: string, line: string | null | undefined) {
  return line && memoBeginsWithLine(memo, line)
    ? { line, words: memo.slice(line.length + 1) }
    : { line: null, words: memo }
}

/**
 * How many days the link was open, from the link itself. Rounded: the server counts the days on
 * its own clock, and an hour of summer time may lie between the two dates.
 */
export function waitedDays(link: MemberLink) {
  return Math.round((link.validUntil.getTime() - link.createdAt.getTime()) / DAY_MS)
}

/**
 * The redeem page of the community where the guest's account is, for a link of this community
 * (`codeCommunityUuid`): the federation endpoint (`https://host/api/`) without its api path.
 */
export function redeemAddressIn(community: Community, code: string, codeCommunityUuid: string) {
  const base = community.url.replace(/\/api\/?$/, '')
  return `${base}/redeem/${code}?${new URLSearchParams({ codeCommunityUuid })}`
}
