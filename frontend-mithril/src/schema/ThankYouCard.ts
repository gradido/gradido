// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/** A card's id as the link of a receipt names it, in the address: a GraphQL `Int` above 0. */
export const cardIdInAddressSchema = v.pipe(
  v.string(),
  v.regex(/^\d{1,10}$/),
  v.transform(Number),
  v.minValue(1),
  v.maxValue(2 ** 31 - 1),
)

const ownCardSchema = v.object({
  id: v.number(),
  code: v.string(),
  label: v.string(),
  /** when it was blocked; null while it pays, which one card of a member does at most */
  blockedAt: v.nullable(v.string()),
})
export type OwnThankYouCard = v.InferOutput<typeof ownCardSchema>

/** The member's limits, none where the card function is switched off, and their cards. */
export const thankYouCardSchema = v.object({
  thankYouCardSettings: v.nullable(v.object({ maxPerPayment: v.string(), maxPerDay: v.string() })),
  thankYouCards: v.array(ownCardSchema),
})
export type ThankYouCards = v.InferOutput<typeof thankYouCardSchema>

const changedCardSchema = v.object({ id: v.number() })
export const createThankYouCardSchema = v.object({ createThankYouCard: changedCardSchema })
export const blockThankYouCardSchema = v.object({ blockThankYouCard: changedCardSchema })
export const unblockThankYouCardSchema = v.object({ unblockThankYouCard: changedCardSchema })
