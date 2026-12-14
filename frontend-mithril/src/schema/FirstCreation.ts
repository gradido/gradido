// AI-GENERATED — not an architecture reference
import { FirstCreationStatus, uuidv4Schema } from 'shared/browser'
import * as v from 'valibot'
import {
  FIRST_CREATION_CATEGORIES,
  FIRST_CREATION_CHECKS,
  FIRST_CREATION_MAX_ENTRIES,
} from '@/data/FirstCreation.logic'

/** Where the member stands with the first creation, and what its window shows of it. */
export const firstCreationSchema = v.object({
  /** the member's state, NONE where they have not started (null with the member) */
  state: v.union([v.literal('NONE'), v.enum(FirstCreationStatus)]),
  eligible: v.boolean(),
  message: v.nullable(v.string()),
  entries: v.array(v.object({ memo: v.string() })),
  skippedBefore: v.boolean(),
  referrerAlias: v.nullable(v.string()),
  functionTestsEnabled: v.boolean(),
})

export type FirstCreation = v.InferOutput<typeof firstCreationSchema>

/**
 * What a member has written into the window and not yet sent, kept for the tab: theirs only, a
 * member signed in after them in the same tab does not find it.
 */
export const firstCreationDraftSchema = v.object({
  gradidoID: uuidv4Schema,
  checks: v.array(v.picklist(FIRST_CREATION_CHECKS)),
  entries: v.pipe(
    v.array(
      v.object({
        id: v.pipe(v.number(), v.integer(), v.minValue(0)),
        stem: v.picklist(FIRST_CREATION_CATEGORIES.flatMap((category) => category.stems)),
        text: v.string(),
      }),
    ),
    v.maxLength(FIRST_CREATION_MAX_ENTRIES),
  ),
})

export const firstCreationStatusSchema = v.object({ firstCreationStatus: firstCreationSchema })
export const submitFirstCreationSchema = v.object({ submitFirstCreation: firstCreationSchema })
export const skipFirstCreationSchema = v.object({ skipFirstCreation: v.boolean() })
export const declareProjectAccountSchema = v.object({ declareProjectAccount: v.boolean() })
