// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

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

const changedCardSchema = v.object({ id: v.number() })
export const createThankYouCardSchema = v.object({ createThankYouCard: changedCardSchema })
export const blockThankYouCardSchema = v.object({ blockThankYouCard: changedCardSchema })
export const unblockThankYouCardSchema = v.object({ unblockThankYouCard: changedCardSchema })

const changedSettingsSchema = v.object({ updatedAt: v.string() })
export const setThankYouCardSettingsSchema = v.object({
  setThankYouCardSettings: changedSettingsSchema,
})
export const setThankYouCardLimitsSchema = v.object({
  setThankYouCardLimits: changedSettingsSchema,
})
