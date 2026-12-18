// AI-GENERATED — not an architecture reference
import { SupportTicketResubmission, SupportTicketStatus } from 'database'
import {
  messageSchemaWithMessages,
  positiveIntegerSchema,
  supportTicketTextSchemaWithMessages,
} from 'shared'
import * as v from 'valibot'
import {
  GROUPED_FILTER,
  HANDLED_FILTER,
  UNTAGGED_FILTER,
} from '@/graphql/resolver/util/findContributions'
import { SUPPORT_TICKETS_PAGE_SIZE_MAX } from './SupportTicket.logic'

// ⛔ The messages quote nothing of what was sent: a message can end up in the error log.
const TEXT_REFUSED = 'Support request: the text is too short or too long'
const MESSAGE_REFUSED = 'Support request: the message is too short or too long'

/** The words of a request (SUA-015, SUA-020), without the blanks around them. */
export const supportTicketTextSchema = supportTicketTextSchemaWithMessages({
  required: TEXT_REFUSED,
  tooShort: TEXT_REFUSED,
  tooLong: TEXT_REFUSED,
})

/** A message in the thread of a request, the bounds of a chat message (SUA-020). */
export const supportTicketMessageSchema = messageSchemaWithMessages({
  required: MESSAGE_REFUSED,
  tooShort: MESSAGE_REFUSED,
  tooLong: MESSAGE_REFUSED,
})

/**
 * A resubmission as the admin's form sends it (K4): a moment as Date.prototype.toISOString writes
 * it -- nothing that rolls over ("2026-02-30T…" is March) or would be read in the server's time
 * zone --, null to take it away, or nothing where the form's box was not touched: then the request
 * keeps what it has ('keep'). A moment in the past is no error: it hides nothing.
 */
export const supportTicketResubmissionSchema = v.pipe(
  v.optional(
    v.nullable(
      v.pipe(
        v.string(),
        v.check((text) => {
          const moment = new Date(text)
          return !Number.isNaN(moment.getTime()) && moment.toISOString() === text
        }, 'Support request: the resubmission is no moment'),
        v.transform((text) => new Date(text)),
      ),
    ),
  ),
  v.transform((moment): SupportTicketResubmission => (moment === undefined ? 'keep' : moment)),
)

/** A page of the member's own requests. */
export const supportTicketsPageSchema = v.object({
  currentPage: positiveIntegerSchema,
  pageSize: v.pipe(positiveIntegerSchema, v.maxValue(SUPPORT_TICKETS_PAGE_SIZE_MAX)),
})

/**
 * A page of the moderation's list: the states of a tab -- never none --, the page, the search as
 * it was typed and the group filter as the admin's choice sends it, both may be empty, and whether
 * what waits for a resubmission is hidden (K4) -- or alone listed, for the start page's line.
 */
export const adminSupportTicketsPageSchema = v.object({
  statuses: v.pipe(v.array(v.enum(SupportTicketStatus)), v.nonEmpty()),
  ...supportTicketsPageSchema.entries,
  query: v.string(),
  creationGroup: v.picklist(['', GROUPED_FILTER, UNTAGGED_FILTER, HANDLED_FILTER]),
  creationGroupId: v.nullable(positiveIntegerSchema),
  hideResubmission: v.boolean(),
  onlyResubmission: v.boolean(),
})
