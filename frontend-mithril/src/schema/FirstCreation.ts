// AI-GENERATED — not an architecture reference
import { FirstCreationStatus, uuidv4StringSchema } from 'shared/browser'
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
  // for an admin, where the function tests are on: what is left of the month's runs, and whether
  // this account signs the first creations, and so cannot be the one to test them
  testRunsLeft: v.nullable(v.number()),
  isFirstCreationSigner: v.nullable(v.boolean()),
})

export type FirstCreation = v.InferOutput<typeof firstCreationSchema>

/**
 * What a member has written into the window and not yet sent, kept for the tab: theirs only, a
 * member signed in after them in the same tab does not find it.
 */
export const firstCreationDraftSchema = v.object({
  gradidoID: uuidv4StringSchema,
  checks: v.array(v.picklist(FIRST_CREATION_CHECKS)),
  entries: v.pipe(
    v.array(
      v.object({
        id: v.pipe(v.number(), v.integer(), v.minValue(0)),
        stem: v.picklist(FIRST_CREATION_CATEGORIES.flatMap((category) => category.stems)),
        text: v.string(),
        opening: v.string(),
      }),
    ),
    v.maxLength(FIRST_CREATION_MAX_ENTRIES),
  ),
})

export const firstCreationStatusSchema = v.object({ firstCreationStatus: firstCreationSchema })
export const submitFirstCreationSchema = v.object({ submitFirstCreation: firstCreationSchema })
