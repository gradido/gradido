// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/** The member's limits for the thank-you card: none where the card is switched off. */
export const thankYouCardSettingsSchema = v.object({
  thankYouCardSettings: v.nullable(v.object({ updatedAt: v.string() })),
})

/** The member's thank-you cards: a blocked one names when. */
export const thankYouCardsSchema = v.object({
  thankYouCards: v.array(v.object({ id: v.number(), blockedAt: v.nullable(v.string()) })),
})
