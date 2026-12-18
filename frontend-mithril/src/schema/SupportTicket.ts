// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { dateSchema, threadMessageSchema } from './Contribution'
import { creationGroupSchema } from './CreationGroup'

export const supportTicketStatusSchema = v.picklist(['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED'])

export type SupportTicketStatus = v.InferOutput<typeof supportTicketStatusSchema>

export const supportTicketSchema = v.object({
  id: v.number(),
  text: v.string(),
  status: supportTicketStatusSchema,
  creationGroupTag: v.nullable(v.string()),
  creationGroupName: v.nullable(v.string()),
  createdAt: dateSchema,
})

export type SupportTicket = v.InferOutput<typeof supportTicketSchema>

export const listSupportTicketsSchema = v.object({
  listSupportTickets: v.object({ count: v.number(), tickets: v.array(supportTicketSchema) }),
})

export type SupportTicketPage = v.InferOutput<typeof listSupportTicketsSchema>['listSupportTickets']

export const listSupportTicketMessagesSchema = v.object({
  listSupportTicketMessages: v.array(threadMessageSchema),
})

export const createSupportTicketSchema = v.object({
  createSupportTicket: v.object({ id: v.number() }),
})

export const createSupportTicketMessageSchema = v.object({
  createSupportTicketMessage: threadMessageSchema,
})

/**
 * The answer to `communityFacts`: every group, and who administers and moderates the
 * community, by alias, with the groups each looks after.
 */
export const communityFactsSchema = v.object({
  creationGroups: v.array(creationGroupSchema),
  searchAdminUsers: v.object({
    userList: v.array(
      v.object({
        alias: v.string(),
        role: v.string(),
        visibleCreationGroups: v.array(v.string()),
        seesAllCreationGroups: v.boolean(),
        seesUntagged: v.boolean(),
      }),
    ),
  }),
})

export type Staff = v.InferOutput<typeof communityFactsSchema>['searchAdminUsers']['userList']
