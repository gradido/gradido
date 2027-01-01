// AI-GENERATED — not an architecture reference
import { GDD_PER_HOUR } from 'shared/browser'
import type { Sign } from '@/components/ui/Legend'
import { IconType } from '@/components/ui/VariantIcon'
import type { ContributionStatus, SupportTicketStatus } from '@/schema'

/** The sign each state of a contribution carries, in its row and in the legend beside the list. */
export const CONTRIBUTION_SIGNS: Record<ContributionStatus, Sign> = {
  PENDING: { icon: IconType.bellFill, variant: 'primary' },
  IN_PROGRESS: { icon: IconType.question, variant: '205' },
  CONFIRMED: { icon: IconType.check, variant: 'success' },
  DENIED: { icon: IconType.xCircle, variant: 'warning' },
  DELETED: { icon: IconType.trash, variant: 'danger' },
}

/** The same for a support request: a question back is no colour of its own there. */
export const SUPPORT_TICKET_SIGNS: Record<SupportTicketStatus, Sign> = {
  OPEN: { icon: IconType.bellFill, variant: 'primary' },
  IN_PROGRESS: { icon: IconType.question, variant: 'primary' },
  CLOSED: { icon: IconType.check, variant: 'success' },
  DELETED: { icon: IconType.trash, variant: 'danger' },
}

/** The hours an amount stands for, to two places at most. */
export function hoursOf(amount: number) {
  return Number((amount / GDD_PER_HOUR).toFixed(2))
}

/** The first day a contribution may be dated to: the first of last month. */
export function earliestContributionDate(now: Date) {
  return new Date(now.getFullYear(), now.getMonth() - 1, 1)
}

/** A month as `YYYY-MM`, `month` from 0: months are compared as text, never through a time zone. */
export function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

/**
 * The day of a contribution as `YYYY-MM-DD`: the server keeps a date, sent as its midnight in UTC,
 * so it is read in UTC. In local time a device west of UTC would take it for the day before.
 */
export function contributionDay(date: Date) {
  return date.toISOString().slice(0, 10)
}

/** The fields of a contribution as typed: kept by the page, so a look at another tab loses none. */
export type ContributionDraft = { date: string; memo: string; hours: string }

/** The fields as `contribution` fills them, empty for a new one. */
export function contributionDraft(contribution?: {
  contributionDate: Date
  memo: string
  amount: number
}): ContributionDraft {
  return contribution
    ? {
        date: contributionDay(contribution.contributionDate),
        memo: contribution.memo,
        hours: hoursOf(contribution.amount).toFixed(2),
      }
    : { date: '', memo: '', hours: '' }
}

/** `date` as a date input holds it, by the clock of the device. */
export function dateInputValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/**
 * The two groups a handing on of a request names, before and after, a line each: an empty line
 * is none (`''`). Null where the words have another shape.
 */
export function reassignedGroups(message: string): [string, string] | null {
  const lines = message.split('\n')
  return lines.length === 2 ? [lines[0], lines[1]] : null
}
