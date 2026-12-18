// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { gddSchema } from './Transaction'

/** What may still be created in one month (`month` from 0). */
export const openCreationSchema = v.object({
  year: v.number(),
  month: v.number(),
  amount: gddSchema,
})

export type OpenCreation = v.InferOutput<typeof openCreationSchema>

/** The answer to `graphql/openCreations.ts`: the months from the oldest to the current one. */
export const openCreationsSchema = v.pipe(
  v.object({ openCreations: v.array(openCreationSchema) }),
  v.transform(({ openCreations }) => openCreations),
)
