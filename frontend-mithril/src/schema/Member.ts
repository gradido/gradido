// AI-GENERATED — not an architecture reference
import { nonEmptyStringSchema } from 'config-schema/schema'
import { FirstCreationStatus, locationSchema, uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'

/** The member signed in, as `login` and `verifyLogin` answer. */
export const memberSchema = v.object({
  gradidoID: uuidv4StringSchema,
  communityUuid: v.string(),
  alias: v.nullable(v.string()),
  firstName: v.nullable(v.string()),
  lastName: v.nullable(v.string()),
  language: v.string(),
  role: v.nullable(v.string()),
  createdAt: v.string(),
  emailChecked: v.boolean(),
  klickTipp: v.nullable(v.object({ newsletterState: v.boolean() })),
  avatar: v.nullable(v.string()),
  avatarVisibleToMembers: v.nullable(v.boolean()),
  creationAllowed: v.boolean(),
  firstCreationStatus: v.nullable(v.enum(FirstCreationStatus)),
  // whether the windows of the first logins are due: the name the system built is still held,
  // the words of the event link the member came by, the first creation's window opens
  aliasSettled: v.nullable(v.boolean()),
  eventMatchingArrival: v.nullable(v.string()),
  firstCreationEligible: v.nullable(v.boolean()),
  transfersInChat: v.nullable(v.boolean()),
  gmsAllowed: v.nullable(v.boolean()),
  gmsPublishLocation: v.nullable(v.string()),
  humhubAllowed: v.nullable(v.boolean()),
  userLocation: v.nullable(locationSchema),
  // never chosen is not hidden, as in the old wallet
  hideAmountGDD: v.nullable(v.boolean(), false),
  hideAmountGDT: v.nullable(v.boolean(), false),
})

export type Member = v.InferOutput<typeof memberSchema>

export const backendMemberSchema = v.object({
  ...memberSchema.entries,
  liteToken: v.nullish(nonEmptyStringSchema),
})

export type BackendMember = v.InferOutput<typeof backendMemberSchema>

/** The answer of `ownEmail`. */
export const ownEmailSchema = v.object({
  verifyLogin: v.object({ emailContact: v.object({ email: v.string() }) }),
})

/** The answer of `verifyLogin`: the member the token is of. */
export const verifyLoginSchema = v.object({ verifyLogin: memberSchema })
