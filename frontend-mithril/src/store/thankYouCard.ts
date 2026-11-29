// AI-GENERATED — not an architecture reference
import { thankYouCardSettingsSchema, thankYouCardsSchema } from '@/data/ThankYouCard.schema'
import { thankYouCardSettings, thankYouCards } from '@/graphql/thankYouCard'
import { Resource } from './Resource'

/** The thank-you card's limits and the cards: read by the settings menu and the card's page. */
export const cardSettings = new Resource(thankYouCardSettings, thankYouCardSettingsSchema)
export const cards = new Resource(thankYouCards, thankYouCardsSchema)
