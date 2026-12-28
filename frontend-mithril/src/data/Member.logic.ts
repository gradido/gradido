// AI-GENERATED — not an architecture reference
import type { Member } from '../schema/Member'

// how long a new account is fully open before its address is confirmed (EM-013)
const CONFIRMATION_GRACE_MS = 24 * 60 * 60 * 1000

/**
 * Until when an unconfirmed address leaves the account fully open, or null where the address
 * is confirmed. One clock for the strip inside the grace and the window after it (step 5).
 */
export function confirmationDeadline(member: Member) {
  return member.emailChecked
    ? null
    : new Date(new Date(member.createdAt).getTime() + CONFIRMATION_GRACE_MS)
}
