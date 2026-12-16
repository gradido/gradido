// AI-GENERATED — not an architecture reference

/**
 * The lines under what is open on the start page -- what waits for the moderation, what waits for
 * the member, what is put off to a resubmission --, each a link to the open tab of its page listing
 * only those (Bernd, 01.12.2026): `?waiting=…` in the address, a note with ✕ on the page.
 */
export const WAITING_LINES = ['moderation', 'member', 'resubmission'] as const
export type WaitingLine = (typeof WAITING_LINES)[number]

/** The line an address names, or null where it names none the pages know. */
export const waitingLineOf = (param: unknown): WaitingLine | null =>
  WAITING_LINES.find((line) => line === param) ?? null
