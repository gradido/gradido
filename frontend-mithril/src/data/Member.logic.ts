// AI-GENERATED — not an architecture reference
import { CONFIRMATION_GRACE_PERIOD_HOURS } from 'shared/browser'
import type { Member } from '../schema/Member'

/**
 * Until when an unconfirmed address leaves the account fully open, or null where the address
 * is confirmed. One clock for the strip inside the grace and the window after it (step 5).
 */
export function confirmationDeadline(member: Member) {
  return member.emailChecked
    ? null
    : new Date(
        new Date(member.createdAt).getTime() + CONFIRMATION_GRACE_PERIOD_HOURS * 60 * 60 * 1000,
      )
}
