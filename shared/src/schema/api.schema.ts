import * as v from 'valibot'
import { FirstCreationStatus } from '../enum'
import {
  decimalStringSchema,
  emailSchema,
  jsonTextSchema,
  positiveIntegerTextSchema,
  uuidSchema,
} from './base.schema'
import { locationSchema } from './location.schema'
import { projectBrandingSchema } from './projectBranding.schema'
import { passwordSchema } from './user.schema'

// The parameters and answers of the backend's REST routes (shared/src/api): the backend checks
// with them what it takes and sends, the wallet what it receives. Nothing of Elysia here, so that
// `shared/browser` can export them.

export const versionSchema = v.object({
  commit: v.string(),
  source: v.picklist(['git', 'env', 'unknown']),
})
export type VersionResult = v.InferOutput<typeof versionSchema>

export const projectBrandingBannerParameterSchema = v.object({
  alias: projectBrandingSchema.entries.alias,
})
export type ProjectBrandingBannerParameter = v.InferOutput<
  typeof projectBrandingBannerParameterSchema
>

export const projectBrandingBannerResultSchema = v.object({
  logoUrl: projectBrandingSchema.entries.logoUrl,
})
export type ProjectBrandingBannerResult = v.InferOutput<typeof projectBrandingBannerResultSchema>

/**
 * The sign-in. `project`: the project whose sign-in page it is. `keepSignedIn`: the device keeps
 * the member signed in ("Angemeldet bleiben").
 */
export const loginBodySchema = v.object({
  email: emailSchema,
  password: v.pipe(v.string(), v.nonEmpty()),
  project: v.optional(projectBrandingSchema.entries.alias),
  keepSignedIn: v.optional(v.boolean()),
})
export type LoginBody = v.InferOutput<typeof loginBodySchema>

/** The member signed in, as only they themselves are told. */
export const memberResultSchema = v.object({
  gradidoID: jsonTextSchema,
  communityUuid: jsonTextSchema,
  alias: v.string(),
  firstName: v.nullable(v.string()),
  lastName: v.nullable(v.string()),
  language: v.string(),
  role: v.nullable(v.string()),
  createdAt: jsonTextSchema,
  email: v.string(),
  emailChecked: v.boolean(),
  klickTipp: v.object({ newsletterState: v.boolean() }),
  // the small picture as base64, without a data URI prefix
  avatar: v.nullable(v.string()),
  avatarVisibleToMembers: v.boolean(),
  creationAllowed: v.boolean(),
  firstCreationStatus: v.nullable(v.enum(FirstCreationStatus)),
  aliasSettled: v.boolean(),
  eventMatchingArrival: v.nullable(v.string()),
  firstCreationEligible: v.boolean(),
  transfersInChat: v.boolean(),
  gmsAllowed: v.boolean(),
  gmsPublishLocation: v.string(),
  humhubAllowed: v.boolean(),
  userLocation: v.nullable(locationSchema),
  hideAmountGDD: v.boolean(),
  hideAmountGDT: v.boolean(),
})
export type MemberResult = v.InferOutput<typeof memberResultSchema>

/** As `memberResultSchema`, with the device's long-lived sign-in where it was asked for. */
export const loginResultSchema = v.object({
  ...memberResultSchema.entries,
  liteToken: v.nullable(v.string()),
})
export type LoginResult = v.InferOutput<typeof loginResultSchema>

/** The sign-out. `liteToken`: the device's long-lived sign-in, which ends with it. */
export const logoutBodySchema = v.object({ liteToken: v.optional(v.string()) })
export type LogoutBody = v.InferOutput<typeof logoutBodySchema>
export const logoutResultSchema = v.object({ signedOut: v.literal(true) })

export const balanceResultSchema = v.object({ balance: decimalStringSchema })
export type BalanceResult = v.InferOutput<typeof balanceResultSchema>

// null: GDT is off, or the GDT server could not be asked -- no amount, not 0
export const gdtBalanceResultSchema = v.object({ balanceGDT: v.nullable(v.number()) })
export type GdtBalanceResult = v.InferOutput<typeof gdtBalanceResultSchema>

export const creationGroupResultSchema = v.object({
  id: v.number(),
  tag: v.string(),
  name: v.nullable(v.string()),
})
export type CreationGroupResult = v.InferOutput<typeof creationGroupResultSchema>

/**
 * The picture that goes with a message: what to fetch it by and its size; null without one. The
 * uuid is what its reader takes one for: a value on the way into JSON, or its text.
 */
export function messageImageSchemaOf<TUuid extends v.GenericSchema>(imageUuid: TUuid) {
  return v.nullable(v.object({ imageUuid, width: v.number(), height: v.number() }))
}
const messageImageResultSchema = messageImageSchemaOf(jsonTextSchema)

/**
 * A message of a thread, a contribution's or a support request's: the author by alias, the colour
 * of their circle and their uuid pair, each null where the message has no author.
 */
export const threadMessageResultSchema = v.object({
  id: v.number(),
  message: v.string(),
  createdAt: jsonTextSchema,
  type: v.string(),
  userAlias: v.nullable(v.string()),
  userAvatarColorIndex: v.nullable(v.number()),
  userGradidoID: v.nullable(jsonTextSchema),
  userCommunityUuid: v.nullable(jsonTextSchema),
  userAvatarUpdatedAt: v.nullable(jsonTextSchema),
  image: messageImageResultSchema,
})

const communityContributionEntries = {
  id: v.number(),
  amount: jsonTextSchema,
  memo: v.string(),
  creationGroups: v.array(v.object({ tag: v.string(), name: v.nullable(v.string()) })),
  contributionDate: jsonTextSchema,
  contributionStatus: v.string(),
  updatedBy: v.nullable(v.number()),
}

/** One of the community's contributions: never with a name. */
export const communityContributionResultSchema = v.object(communityContributionEntries)

/** One of the member's own contributions, with its thread; `moderatorId`: who took it on. */
export const ownContributionResultSchema = v.object({
  ...communityContributionEntries,
  messagesCount: v.number(),
  // none where the server loaded no thread
  messages: v.nullable(v.array(threadMessageResultSchema)),
  moderatorId: v.nullable(v.number()),
  createdAt: jsonTextSchema,
  // beside the words, for the member and the moderation: the community's list has neither
  image: messageImageResultSchema,
  fileLink: v.nullable(v.string()),
})

/**
 * A page of a list of contributions, with its search and its group, a token or an id; with `withGroups` the groups
 * its filter offers, asked once with the first page.
 */
export const contributionsParameterSchema = v.object({
  currentPage: positiveIntegerTextSchema,
  pageSize: positiveIntegerTextSchema,
  query: v.optional(v.string()),
  // the filter's tokens of findContributions: in a group, in none
  creationGroup: v.optional(v.picklist(['*grouped', '*untagged'])),
  creationGroupId: v.optional(positiveIntegerTextSchema),
  // a boolean, as the client sends it, and as text, as the query string carries it
  withGroups: v.optional(
    v.pipe(
      v.union([v.boolean(), v.picklist(['true', 'false'])]),
      v.transform((on) => on === true || on === 'true'),
    ),
  ),
})
export type ContributionsParameter = v.InferOutput<typeof contributionsParameterSchema>

export const ownContributionsResultSchema = v.object({
  count: v.number(),
  contributions: v.array(ownContributionResultSchema),
  groups: v.optional(v.array(creationGroupResultSchema)),
})
export type OwnContributionsResult = v.InferOutput<typeof ownContributionsResultSchema>

/** The community's list, of the last `windowMonths` months. */
export const communityContributionsResultSchema = v.object({
  count: v.number(),
  windowMonths: v.number(),
  contributions: v.array(communityContributionResultSchema),
  groups: v.optional(v.array(creationGroupResultSchema)),
})
export type CommunityContributionsResult = v.InferOutput<typeof communityContributionsResultSchema>

/** How many of the member's contributions wait for their answer: a moderator asked back. */
export const contributionsInProgressResultSchema = v.object({ count: v.number() })
export type ContributionsInProgressResult = v.InferOutput<
  typeof contributionsInProgressResultSchema
>

/** The device's offset to UTC in minutes, as `Date.getTimezoneOffset` gives it. */
export const timezoneParameterSchema = v.object({
  timezoneOffset: v.pipe(
    v.union([v.number(), v.string()]),
    v.transform(Number),
    v.integer(),
    v.minValue(-27 * 60),
    v.maxValue(27 * 60),
  ),
})
export type TimezoneParameter = v.InferOutput<typeof timezoneParameterSchema>

/** What may still be created in one month (`month` from 0), from the oldest month to this one. */
export const openCreationsResultSchema = v.array(
  v.object({ year: v.number(), month: v.number(), amount: jsonTextSchema }),
)
export type OpenCreationsResult = v.InferOutput<typeof openCreationsResultSchema>

/** Every group, and the one a group field starts with: the member's last choice, or none. */
export const creationGroupChoiceResultSchema = v.object({
  creationGroups: v.array(creationGroupResultSchema),
  suggestedCreationGroup: v.nullable(creationGroupResultSchema),
})
export type CreationGroupChoiceResult = v.InferOutput<typeof creationGroupChoiceResultSchema>

/** The form of a new contribution: what is open, and its group field. */
export const contributionFormResultSchema = v.object({
  openCreations: openCreationsResultSchema,
  ...creationGroupChoiceResultSchema.entries,
})
export type ContributionFormResult = v.InferOutput<typeof contributionFormResultSchema>

/** Every group, and who administers and moderates the community, by alias, with their groups. */
export const communityFactsResultSchema = v.object({
  creationGroups: v.array(creationGroupResultSchema),
  staff: v.array(
    v.object({
      alias: v.string(),
      role: v.string(),
      visibleCreationGroups: v.array(v.string()),
      seesAllCreationGroups: v.boolean(),
      seesUntagged: v.boolean(),
    }),
  ),
})
export type CommunityFactsResult = v.InferOutput<typeof communityFactsResultSchema>

/**
 * What the settings ask before they show the account: the address in force, the change of it under
 * way, and how often the user name may still be changed. `ownAliases`: coming back to one is free.
 */
export const accountSettingsResultSchema = v.object({
  email: v.string(),
  pendingEmailChange: v.nullable(v.object({ email: v.string(), resendAllowedAt: jsonTextSchema })),
  aliasStatus: v.object({
    changesLeft: v.number(),
    nextChangeAt: v.nullable(jsonTextSchema),
    ownAliases: v.array(v.string()),
  }),
})
export type AccountSettingsResult = v.InferOutput<typeof accountSettingsResultSchema>

/**
 * A new password, with the one in force. `keepSignedIn`: the device keeps the member signed in
 * ("Angemeldet bleiben"); the new password ends every such sign-in, and this one starts anew.
 */
export const changePasswordBodySchema = v.object({
  password: v.pipe(v.string(), v.nonEmpty()),
  passwordNew: passwordSchema,
  keepSignedIn: v.boolean(),
})
export type ChangePasswordBody = v.InferOutput<typeof changePasswordBodySchema>

/** The device's new long-lived sign-in, where it was asked for. */
export const changePasswordResultSchema = v.object({ liteToken: v.nullable(v.string()) })
export type ChangePasswordResult = v.InferOutput<typeof changePasswordResultSchema>

const positiveAmountSchema = v.pipe(
  decimalStringSchema,
  v.check((amount) => Number(amount) > 0, 'An amount above 0'),
)

/**
 * A change of the thank-you card's settings: only what is given changes. A PIN switches card
 * payment on where it is off, with the community's first limits where none are given; limits
 * alone are refused there. The rules of the PIN the server checks.
 */
export const thankYouCardSettingsBodySchema = v.pipe(
  v.object({
    pin: v.optional(v.pipe(v.string(), v.regex(/^\d{6}$/))),
    maxPerPayment: v.optional(positiveAmountSchema),
    maxPerDay: v.optional(positiveAmountSchema),
  }),
  v.check((body) => Object.values(body).some((given) => given !== undefined), 'Nothing to change'),
)
export type ThankYouCardSettingsBody = v.InferOutput<typeof thankYouCardSettingsBodySchema>

/** The limits as they stand after the change. */
export const thankYouCardSettingsResultSchema = v.object({
  maxPerPayment: decimalStringSchema,
  maxPerDay: decimalStringSchema,
})
export type ThankYouCardSettingsResult = v.InferOutput<typeof thankYouCardSettingsResultSchema>

/** The code of a mailed link, as its address carries it: checked by the server, not here. */
export const optInParameterSchema = v.object({ code: v.string() })
export type OptInParameter = v.InferOutput<typeof optInParameterSchema>

/** A code that still sets a password; any other is refused with a text, 404. */
export const optInResultSchema = v.object({ valid: v.literal(true) })

/**
 * The communities Gradido can be sent to: this one first, then the others whose federation
 * answered lately, by name.
 */
export const reachableCommunitiesResultSchema = v.array(
  v.object({
    foreign: v.boolean(),
    uuid: jsonTextSchema,
    name: v.nullable(v.string()),
    description: v.nullable(v.string()),
    url: v.string(),
  }),
)
export type ReachableCommunitiesResult = v.InferOutput<typeof reachableCommunitiesResultSchema>

/** How many accounts the community has: its own, not deleted. */
export const communityStatisticsResultSchema = v.object({ totalUsers: v.number() })
export type CommunityStatisticsResult = v.InferOutput<typeof communityStatisticsResultSchema>

/** The longest page of requests: the PAGE_SIZE of the wallet's list and of the admin's. */
export const SUPPORT_TICKETS_PAGE_SIZE_MAX = 25

/** A page of the member's own requests. */
export const supportTicketsPageSchema = v.object({
  currentPage: positiveIntegerTextSchema,
  pageSize: v.pipe(positiveIntegerTextSchema, v.maxValue(SUPPORT_TICKETS_PAGE_SIZE_MAX)),
})
export type SupportTicketsPage = v.InferOutput<typeof supportTicketsPageSchema>

export const supportTicketsResultSchema = v.object({
  count: v.number(),
  tickets: v.array(
    v.object({
      id: v.number(),
      text: v.string(),
      status: v.picklist(['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED']),
      creationGroupTag: v.nullable(v.string()),
      creationGroupName: v.nullable(v.string()),
      createdAt: jsonTextSchema,
      matchingVisible: v.boolean(),
      image: messageImageResultSchema,
    }),
  ),
})
export type SupportTicketsResult = v.InferOutput<typeof supportTicketsResultSchema>

export const supportTicketParameterSchema = v.object({ id: positiveIntegerTextSchema })
export type SupportTicketParameter = v.InferOutput<typeof supportTicketParameterSchema>

/** The thread of one of the member's own requests, the oldest message first. */
export const supportTicketMessagesResultSchema = v.array(threadMessageResultSchema)
export type SupportTicketMessagesResult = v.InferOutput<typeof supportTicketMessagesResultSchema>

/** The longest page of the booking list. */
export const TRANSACTION_LIST_PAGE_SIZE_MAX = 100

/**
 * A page of the member's booking list, the newest first. With `counterpartyGradidoId` only the
 * bookings shared with that member, `counterpartyCommunityUuid` where they are of another community.
 */
export const transactionListParameterSchema = v.pipe(
  v.object({
    currentPage: positiveIntegerTextSchema,
    pageSize: v.pipe(positiveIntegerTextSchema, v.maxValue(TRANSACTION_LIST_PAGE_SIZE_MAX)),
    counterpartyGradidoId: v.optional(uuidSchema),
    counterpartyCommunityUuid: v.optional(uuidSchema),
  }),
  v.check(
    ({ counterpartyGradidoId, counterpartyCommunityUuid }) =>
      counterpartyGradidoId !== undefined || counterpartyCommunityUuid === undefined,
    'counterpartyCommunityUuid without counterpartyGradidoId',
  ),
  // the native read takes the offset as an unsigned 32-bit integer
  v.check(
    ({ currentPage, pageSize }) => (currentPage - 1) * pageSize <= 4294967295,
    'currentPage beyond the list',
  ),
)
export type TransactionListParameter = v.InferOutput<typeof transactionListParameterSchema>
