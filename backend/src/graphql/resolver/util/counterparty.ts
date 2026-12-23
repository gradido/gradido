// AI-GENERATED — not an architecture reference
import { User } from '@model/User'
import {
  BookingCounterparty,
  dbSelectForeignMemberAvatarDates,
  foreignMemberAvatarDateKey,
} from 'database'
import { Uuid } from 'shared'
import { getCommunityName, resolveCommunityUuid } from './communities'

/** Community names by uuid, each asked once for the request it is made for; '' when unknown. */
export function memoisedCommunityNames(): (communityUuid: Uuid) => Promise<string> {
  const names = new Map<string, Promise<string>>()
  return (communityUuid) => {
    const known = names.get(communityUuid.key)
    if (known) {
      return known
    }
    const asked = getCommunityName(communityUuid)
    names.set(communityUuid.key, asked)
    return asked
  }
}

/**
 * When each of these members of OTHER communities last changed the picture their community
 * lets members see -- as the refresh last heard it (refreshForeignMemberAvatarDates, AS-019).
 * The contact list calls this with every such member of the page, and it asks once for all of
 * them. The booking list joins foreign_member_avatar_dates in its own query.
 *
 * ⛔ Only members of other communities. A member of this community has their date from their
 * own picture (dbFindMemberAvatarTimestamps) and must not be handed in: they are not asked
 * about over there, so this would set their date to null.
 *
 * Null where the refresh stored "nothing to show", where it has no answer yet (the pair has no
 * row), and for a member without a uuid to look up by -- the wallet shows letters for all.
 */
export const fillForeignMemberAvatarDates = async (users: User[]): Promise<void> => {
  const dates = await dbSelectForeignMemberAvatarDates(
    users
      .filter((user) => user.communityUuid)
      .map((user) => ({ communityUuid: user.communityUuid, gradidoId: user.gradidoID })),
  )
  for (const user of users) {
    user.avatarUpdatedAt = user.communityUuid
      ? (dates.get(
          foreignMemberAvatarDateKey({
            communityUuid: user.communityUuid,
            gradidoId: user.gradidoID,
          }),
        ) ?? null)
      : null
  }
}

/**
 * The member a booking list is narrowed to, from the reference the contact window sends:
 * the pair, with the home community filled in where the reference names none.
 *
 * A pair nobody is stored under is not an error -- it is a counterparty with no row and,
 * almost certainly, no bookings: the list comes back empty under its own heading, and that
 * is the true answer. What it can NOT do is widen the list: `dbCountTransactionsByUserId`
 * keeps the caller's own id in the condition, whatever arrives here.
 */
export const bookingCounterparty = async (ref: {
  gradidoID: Uuid
  communityUuid?: Uuid | null
}): Promise<BookingCounterparty> => {
  return {
    gradidoId: ref.gradidoID,
    communityUuid: await resolveCommunityUuid(ref.communityUuid),
  }
}
