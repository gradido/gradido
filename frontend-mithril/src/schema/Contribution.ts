// AI-GENERATED — not an architecture reference
import {
  communityContributionsResultSchema,
  contributionFormResultSchema,
  messageImageSchemaOf,
  ownContributionsResultSchema,
  uuidv4StringSchema,
} from 'shared/browser'
import * as v from 'valibot'
import { creationGroupChoiceSchema } from './CreationGroup'
import { openCreationSchema } from './OpenCreation'
import { gddSchema } from './Transaction'

/** A moment as the server sends it, as a `Date`. */
export const dateSchema = v.pipe(
  v.string(),
  v.isoTimestamp(),
  v.transform((text) => new Date(text)),
)

export const messageImageSchema = messageImageSchemaOf(uuidv4StringSchema)

/** The picture that goes with words: what to ask for it by, and the room to keep for it. */
export type MessageImage = NonNullable<v.InferOutput<typeof messageImageSchema>>

/**
 * A message of a thread, a contribution's or a support request's: `HISTORY` is an older
 * version of the contribution, `REASSIGNED` the line a handing on of a request left. The author
 * by alias and the colour of their circle; their pair where the message has an author.
 */
export const threadMessageSchema = v.object({
  id: v.number(),
  message: v.string(),
  createdAt: dateSchema,
  type: v.string(),
  userAlias: v.nullable(v.string()),
  userAvatarColorIndex: v.nullable(v.number()),
  userGradidoID: v.nullable(v.string()),
  userCommunityUuid: v.nullable(v.string()),
  /** when the author's picture last changed; none: there is none to show */
  userAvatarUpdatedAt: v.nullable(dateSchema),
  image: messageImageSchema,
})

export type ThreadMessage = v.InferOutput<typeof threadMessageSchema>

export const contributionStatusSchema = v.picklist([
  'PENDING',
  'IN_PROGRESS',
  'CONFIRMED',
  'DENIED',
  'DELETED',
])

export type ContributionStatus = v.InferOutput<typeof contributionStatusSchema>

const contributionEntries = {
  id: v.number(),
  amount: gddSchema,
  memo: v.string(),
  creationGroups: v.array(v.object({ tag: v.string(), name: v.nullable(v.string()) })),
  contributionDate: dateSchema,
  contributionStatus: contributionStatusSchema,
  updatedBy: v.nullable(v.number()),
}

/**
 * One of the member's own contributions: a moderator who took it on (`moderatorId`) holds it. The
 * picture and the link to a file beside its words are the member's and the moderation's alone.
 */
export const ownContributionSchema = v.object({
  ...contributionEntries,
  messagesCount: v.number(),
  messages: v.pipe(
    v.nullable(v.array(threadMessageSchema)),
    v.transform((messages) => messages ?? []),
  ),
  moderatorId: v.nullable(v.number()),
  createdAt: dateSchema,
  image: messageImageSchema,
  fileLink: v.nullable(v.string()),
})

export type OwnContribution = v.InferOutput<typeof ownContributionSchema>

/** The answer of GET /api/contributions/own. */
export const ownContributionsSchema = v.object({
  ...ownContributionsResultSchema.entries,
  contributions: v.array(ownContributionSchema),
})

export const communityContributionSchema = v.object(contributionEntries)

export type CommunityContribution = v.InferOutput<typeof communityContributionSchema>

/** The answer of GET /api/contributions/community. */
export const communityContributionsSchema = v.object({
  ...communityContributionsResultSchema.entries,
  contributions: v.array(communityContributionSchema),
})

export const createContributionSchema = v.object({
  createContribution: v.object({ id: v.number() }),
})

export const updateContributionSchema = v.object({
  updateContribution: v.object({ id: v.number() }),
})

export const createContributionMessageSchema = v.object({
  createContributionMessage: threadMessageSchema,
})

/** The answer of GET /api/contribution-form: the months from the oldest to the current one, the groups. */
export const contributionFormSchema = v.object({
  ...contributionFormResultSchema.entries,
  ...creationGroupChoiceSchema.entries,
  openCreations: v.array(openCreationSchema),
})
