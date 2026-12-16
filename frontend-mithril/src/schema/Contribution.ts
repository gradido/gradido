// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { creationGroupChoiceSchema, creationGroupSchema } from './CreationGroup'
import { openCreationSchema } from './OpenCreation'
import { gddSchema } from './Transaction'

/** A moment as the server sends it, as a `Date`. */
export const dateSchema = v.pipe(
  v.string(),
  v.isoTimestamp(),
  v.transform((text) => new Date(text)),
)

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

/** One of the member's own contributions: a moderator who took it on (`moderatorId`) holds it. */
export const ownContributionSchema = v.object({
  ...contributionEntries,
  messagesCount: v.number(),
  messages: v.pipe(
    v.nullable(v.array(threadMessageSchema)),
    v.transform((messages) => messages ?? []),
  ),
  moderatorId: v.nullable(v.number()),
})

export type OwnContribution = v.InferOutput<typeof ownContributionSchema>

export const listContributionsSchema = v.object({
  myContributionCreationGroups: v.optional(v.array(creationGroupSchema)),
  listContributions: v.object({
    contributionCount: v.number(),
    contributionList: v.array(ownContributionSchema),
  }),
})

export const communityContributionSchema = v.object(contributionEntries)

export type CommunityContribution = v.InferOutput<typeof communityContributionSchema>

export const listAllContributionsSchema = v.object({
  communityCreationGroups: v.optional(v.array(creationGroupSchema)),
  listAllContributions: v.object({
    contributionCount: v.number(),
    windowMonths: v.number(),
    contributionList: v.array(communityContributionSchema),
  }),
})

export const countContributionsInProgressSchema = v.object({
  countContributionsInProgress: v.number(),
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

/** The answer to `newContribution`: the months from the oldest to the current one, the groups. */
export const newContributionSchema = v.object({
  ...creationGroupChoiceSchema.entries,
  openCreations: v.array(openCreationSchema),
})
