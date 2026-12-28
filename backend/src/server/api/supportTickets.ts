// AI-GENERATED — not an architecture reference
import { dbSelectSupportTicketsOfUser } from 'database'
import {
  SupportTicketMessagesResult,
  SupportTicketParameter,
  SupportTicketsPage,
  SupportTicketsResult,
} from 'shared'
import { supportTicketMessagesOf } from '@/graphql/resolver/SupportTicketResolver'

/** GET /api/support-tickets: a page of the member's own requests, as `listSupportTickets`. */
export function supportTickets(
  { id }: { id: number },
  { currentPage, pageSize }: SupportTicketsPage,
): Promise<SupportTicketsResult> {
  return dbSelectSupportTicketsOfUser(id, (currentPage - 1) * pageSize, pageSize)
}

/** GET /api/support-tickets/:id/messages: as the GraphQL query `listSupportTicketMessages`. */
export function supportTicketMessages(
  member: { id: number },
  { id }: SupportTicketParameter,
): Promise<SupportTicketMessagesResult> {
  return supportTicketMessagesOf(id, member.id)
}
