// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { contributorSchema, threadMessageSchema, userRemarkSchema } from './Contribution.schema'

/**
 * The member of a support request, as its row, its face and its opened card read them: the
 * contribution's member without the salutation (Crea's, S2) and without the address, which the
 * request carries beside the member (userEmail).
 */
const supportMemberSchema = v.omit(contributorSchema, ['salutation', 'emailContact'])

const messageImageSchema = v.nullable(
  v.object({ imageUuid: v.string(), width: v.number(), height: v.number() }),
)

/** The picture that goes with a request or a message: what to ask for it by, and its size. */
export type MessageImage = NonNullable<v.InferOutput<typeof messageImageSchema>>

/** A picture of a request or of its thread, in base64; null where there is none to see. */
export const supportTicketImageSchema = v.object({
  adminSupportTicketImage: v.nullable(v.string()),
})

/** A support request as the moderation lists it (adminListSupportTickets). */
export const listedSupportTicketSchema = v.object({
  id: v.number(),
  userId: v.number(),
  // null where the member's account is deleted
  user: v.nullable(supportMemberSchema),
  userEmail: v.nullable(v.string()),
  text: v.string(),
  image: messageImageSchema,
  status: v.picklist(['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED']),
  creationGroupTag: v.nullable(v.string()),
  creationGroupName: v.nullable(v.string()),
  createdAt: v.string(),
  // for a deleted request when and by whom it was deleted
  closedAt: v.nullable(v.string()),
  closedBy: v.nullable(v.number()),
  closedByUserName: v.nullable(v.string()),
  // when a moderator wants it back (K4); one in the past is due
  resubmissionAt: v.nullable(v.string()),
  // the newest message of the dialog, the notes left out
  lastMessageType: v.nullable(v.string()),
  lastMessageByModerator: v.nullable(v.boolean()),
  // the member lets the support look at their matching with this request
  matchingVisible: v.boolean(),
})

export type ListedSupportTicket = v.InferOutput<typeof listedSupportTicketSchema>

export const supportTicketListSchema = v.object({
  adminListSupportTickets: v.object({
    count: v.number(),
    tickets: v.array(listedSupportTicketSchema),
  }),
})

export const supportTicketCountSchema = v.object({
  adminListSupportTickets: v.object({ count: v.number() }),
})

/** The answer to an opened request: its thread, and the remark on its member. */
export const supportThreadSchema = v.object({
  userRemark: v.nullable(userRemarkSchema),
  adminListSupportTicketMessages: v.array(
    v.object({ ...threadMessageSchema.entries, image: messageImageSchema }),
  ),
})

/**
 * The two halves of the open tab in the moderator's groups (adminCountOpenSupportTickets), and
 * apart from them what waits for a resubmission (K4) -- all three in "Meine Gruppen" (MG2) -- and
 * what is open and what waits beyond it.
 */
export const openSupportTicketsSchema = v.object({
  adminCountOpenSupportTickets: v.object({
    forModeration: v.number(),
    forMember: v.number(),
    onResubmission: v.number(),
    elsewhere: v.number(),
    elsewhereOnResubmission: v.number(),
    // switched off in "Meine Gruppen" (MG5): the first three are 0
    off: v.boolean(),
  }),
})

/** Whether members file new requests (supportTicketsMenu, K5); null where the server could not say. */
export const supportSwitchSchema = v.object({
  supportTicketsMenu: v.nullable(v.object({ active: v.boolean() })),
})

/** What holds after the administrator switched (adminSetSupportTicketsActive, K5). */
export const supportSwitchedSchema = v.object({
  adminSetSupportTicketsActive: v.boolean(),
})
