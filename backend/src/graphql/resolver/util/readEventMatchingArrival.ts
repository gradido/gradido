// AI-GENERATED — not an architecture reference
import { dbSelectEventMatchingArrival, dbSelectMatchingEntryByUuid } from 'database'

/**
 * The sentence of the entry an event link made at this account's confirmation, for as long as
 * the wallet has not invited the member onto the map for it (Event-Matching, KA-015) -- null
 * where no invitation is due. Read with the sign-in: the mail of the registration is often opened
 * on another device than the link, and only the account knows how its owner came.
 *
 * The sentence is read off the entry itself, never kept beside it: where the member has changed
 * it, the invitation names it as it stands; where the entry is gone, or is not the member's own,
 * there is nothing to invite them for, and the answer is null.
 */
export async function readEventMatchingArrival(userId: number): Promise<string | null> {
  const arrival = await dbSelectEventMatchingArrival(userId)
  if (!arrival) {
    return null
  }
  const entry = await dbSelectMatchingEntryByUuid(arrival.matchingEntryUuid)
  if (!entry.success || entry.value.userId !== userId) {
    return null
  }
  return entry.value.summary
}
