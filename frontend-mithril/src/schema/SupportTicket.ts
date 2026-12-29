// AI-GENERATED — not an architecture reference
import { communityFactsResultSchema, supportTicketsResultSchema } from 'shared/browser'
import * as v from 'valibot'
import { dateSchema, messageImageSchema, threadMessageSchema } from './Contribution'

export const supportTicketStatusSchema = v.picklist(['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED'])

export type SupportTicketStatus = v.InferOutput<typeof supportTicketStatusSchema>

export const supportTicketSchema = v.object({
  id: v.number(),
  text: v.string(),
  status: supportTicketStatusSchema,
  creationGroupTag: v.nullable(v.string()),
  creationGroupName: v.nullable(v.string()),
  createdAt: dateSchema,
  matchingVisible: v.boolean(),
  image: messageImageSchema,
})

export type SupportTicket = v.InferOutput<typeof supportTicketSchema>

/** The answer of GET /api/support-tickets. */
export const supportTicketsSchema = v.object({
  ...supportTicketsResultSchema.entries,
  tickets: v.array(supportTicketSchema),
})

export type SupportTicketPage = v.InferOutput<typeof supportTicketsSchema>

/** The answer of GET /api/support-tickets/:id/messages. */
export const supportTicketMessagesSchema = v.array(threadMessageSchema)

export const createSupportTicketSchema = v.object({
  createSupportTicket: v.object({ id: v.number() }),
})

export const createSupportTicketMessageSchema = v.object({
  createSupportTicketMessage: threadMessageSchema,
})

/** The answer of GET /api/community-facts. */
export { communityFactsResultSchema as communityFactsSchema }

export type CommunityFacts = v.InferOutput<typeof communityFactsResultSchema>
export type Staff = CommunityFacts['staff']
