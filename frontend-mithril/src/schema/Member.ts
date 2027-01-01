// AI-GENERATED — not an architecture reference
import { nonEmptyStringSchema } from 'config-schema/schema'
import { FirstCreationStatus, locationSchema, uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'

/**
 * The member signed in, as `login` and `verifyLogin` answer: their own view, in which the server
 * gives every setting of theirs (null in `User` is "not yours to know", for another member). Null
 * only where the member has none. A member kept from a wallet before a change of this schema
 * does not parse, and is asked anew (`Session.signInWithKeptToken`).
 */
export const memberSchema = v.object({
  gradidoID: uuidv4StringSchema,
  communityUuid: v.string(),
  alias: v.string(),
  firstName: v.nullable(v.string()),
  lastName: v.nullable(v.string()),
  language: v.string(),
  role: v.nullable(v.string()),
  createdAt: v.string(),
  emailChecked: v.boolean(),
  klickTipp: v.nullable(v.object({ newsletterState: v.boolean() })),
  avatar: v.nullable(v.string()),
  avatarVisibleToMembers: v.boolean(),
  creationAllowed: v.boolean(),
  firstCreationStatus: v.nullable(v.enum(FirstCreationStatus)),
  // whether the windows of the first logins are due: the name the system built is still held,
  // the words of the event link the member came by, the first creation's window opens
  aliasSettled: v.boolean(),
  eventMatchingArrival: v.nullable(v.string()),
  firstCreationEligible: v.boolean(),
  transfersInChat: v.boolean(),
  gmsAllowed: v.boolean(),
  gmsPublishLocation: v.string(),
  humhubAllowed: v.boolean(),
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
