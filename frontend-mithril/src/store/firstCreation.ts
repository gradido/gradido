// AI-GENERATED — not an architecture reference
import { firstCreationStatusSchema } from '@/data/FirstCreation.schema'
import { firstCreationStatus } from '@/graphql/firstCreation'
import { Resource } from './Resource'

/** Where the member stands with the first creation: read by its window and the settings menu. */
export const firstCreation = new Resource(firstCreationStatus, firstCreationStatusSchema)
