// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/**
 * The answer of a mutation that only says it ran: GraphQL wraps the boolean in the mutation's
 * field (`{ adoptAlias: true }`). The field is named, so that an answer without it (`{}`) is a
 * failure and not a success.
 */
export function booleanAnswer<const TField extends string>(field: TField) {
  return v.object({ [field]: v.boolean() } as { [K in TField]: v.BooleanSchema<undefined> })
}

/** The answer of a query for one picture: an image source, null where the picture is not there. */
export function pictureAnswer<const TField extends string>(field: TField) {
  return v.pipe(
    v.object({ [field]: v.nullable(v.string()) } as {
      [K in TField]: v.NullableSchema<v.StringSchema<undefined>, undefined>
    }),
    v.transform((answer) => {
      const picture = (answer as Record<string, string | null>)[field]
      return picture === null ? null : `data:image/jpeg;base64,${picture}`
    }),
  )
}
