// AI-GENERATED — not an architecture reference
import {
  communityFactsResultSchema,
  supportTicketsResultSchema,
  uuidv4StringSchema,
} from 'shared/browser'
import * as v from 'valibot'
import { dateSchema, threadMessageSchema } from './Contribution'

export const supportTicketStatusSchema = v.picklist(['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED'])

export type SupportTicketStatus = v.InferOutput<typeof supportTicketStatusSchema>

const messageImageSchema = v.nullable(
  v.object({ imageUuid: uuidv4StringSchema, width: v.number(), height: v.number() }),
)

/** The picture that goes with a message: what to ask for it by, and the room to keep for it. */
export type MessageImage = NonNullable<v.InferOutput<typeof messageImageSchema>>

const supportTicketMessageSchema = v.object({
  ...threadMessageSchema.entries,
  image: messageImageSchema,
})

/** A picture of a request or of its thread, as an image source; none where it is not there. */
export const supportTicketImageSchema = v.object({
  supportTicketImage: v.nullable(
    v.pipe(
      v.string(),
      v.transform((picture) => `data:image/jpeg;base64,${picture}`),
    ),
  ),
})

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
export const supportTicketMessagesSchema = v.array(supportTicketMessageSchema)

export const createSupportTicketSchema = v.object({
  createSupportTicket: v.object({ id: v.number() }),
})

export const createSupportTicketMessageSchema = v.object({
  createSupportTicketMessage: supportTicketMessageSchema,
})

/** The answer of GET /api/community-facts. */
export { communityFactsResultSchema as communityFactsSchema }

export type CommunityFacts = v.InferOutput<typeof communityFactsResultSchema>
export type Staff = CommunityFacts['staff']
