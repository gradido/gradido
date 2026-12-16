// AI-GENERATED — not an architecture reference
import type { Sign } from '@/components/ui/Legend'
import type { ContributionStatus, SupportTicketStatus } from '@/schema'

/** What an hour of work for the community is worth. */
export const GDD_PER_HOUR = 20

/** The sign each state of a contribution carries, in its row and in the legend beside the list. */
export const CONTRIBUTION_SIGNS: Record<ContributionStatus, Sign> = {
  PENDING: { icon: 'bell-fill', variant: 'primary' },
  IN_PROGRESS: { icon: 'question', variant: '205' },
  CONFIRMED: { icon: 'check', variant: 'success' },
  DENIED: { icon: 'x-circle', variant: 'warning' },
  DELETED: { icon: 'trash', variant: 'danger' },
}

/** The same for a support request: a question back is no colour of its own there. */
export const SUPPORT_TICKET_SIGNS: Record<SupportTicketStatus, Sign> = {
  OPEN: { icon: 'bell-fill', variant: 'primary' },
  IN_PROGRESS: { icon: 'question', variant: 'primary' },
  CLOSED: { icon: 'check', variant: 'success' },
  DELETED: { icon: 'trash', variant: 'danger' },
}

/** The hours an amount stands for, to two places at most. */
export const hoursOf = (amount: number) => Number((amount / GDD_PER_HOUR).toFixed(2))

/** The first day a contribution may be dated to: the first of last month. */
export const earliestContributionDate = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth() - 1, 1)

/** `date` as a date input holds it, by the clock of the device. */
export const dateInputValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/**
 * The two groups a handing on of a request names, before and after, a line each: an empty line
 * is none (`''`). Null where the words have another shape.
 */
export function reassignedGroups(message: string): [string, string] | null {
  const lines = message.split('\n')
  return lines.length === 2 ? [lines[0], lines[1]] : null
}
