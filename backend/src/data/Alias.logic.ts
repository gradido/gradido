// AI-GENERATED — not an architecture reference
import { aliasOriginIsSettled } from 'database'

/**
 * Whether the member's current name is one of their own, not one the system built. Compared
 * without regard to case, because the column is utf8mb4_unicode_ci and so is every lookup that
 * writes it. A member who only changes the capitalisation of their own name keeps the very same
 * row - a `===` here would stop finding it and put them back in front of the first-login window
 * with no way out: keeping the name reports "already settled" without changing anything, so the
 * window would return on every sign-in until they spent one of their four picks.
 */
export function holdsSettledAlias(
  owned: { alias: string; origin: Parameters<typeof aliasOriginIsSettled>[0] }[],
  alias: string | null | undefined,
) {
  const current = alias?.toLowerCase()
  return owned.some(
    (row) => row.alias.toLowerCase() === current && aliasOriginIsSettled(row.origin),
  )
}
