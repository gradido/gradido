import * as v from 'valibot'
import { AVAILABLE_LOCALS, DEFAULT_LANGUAGE } from '../const/constants'
import { Uuid } from '../data/Uuid'

// v.custom, not v.instance: the constructor of Uuid is private
const uuidInstanceSchema = v.custom<Uuid>((value) => value instanceof Uuid, 'Invalid uuid')

/**
 * A uuid as text in the 8-4-4-4-12 form (any case and version), as its 16 bytes (a Uint8Array or
 * a node buffer, as the native reads hand a binary(16) column over) or as a Uuid -- always as Uuid.
 *
 * A Uuid as it is is taken too: the wire schemas of core parse this server's own data on its way
 * out (`v.parse(wireSchema, data)`, Elysia's response check), and JSON.stringify writes it as text.
 */
export const uuidSchema = v.pipe(
  v.union([v.string(), v.instance(Uint8Array), uuidInstanceSchema], 'Invalid uuid'),
  v.rawTransform(({ dataset, addIssue, NEVER }) => {
    const value = dataset.value
    const uuid =
      value instanceof Uuid
        ? value
        : typeof value === 'string'
          ? Uuid.fromString(value)
          : value.length === Uuid.BINARY_SIZE
            ? Uuid.fromBytes(value)
            : null
    if (!uuid) {
      addIssue({ message: 'Invalid uuid' })
      return NEVER
    }
    return uuid
  }),
)

/** As {@link uuidSchema}, of version 4 and the RFC 4122 variant only. */
export const uuidv4Schema = v.pipe(
  uuidSchema,
  v.check((uuid) => uuid.isV4(), 'Invalid uuid'),
)

export type Uuidv4 = v.InferOutput<typeof uuidv4Schema>

/** A uuid v4 as text, in lower case: where a uuid stays text (the browser's storage, its routes). */
export const uuidv4StringSchema = v.pipe(
  v.string(),
  v.check((text) => v.is(uuidv4Schema, text), 'Invalid uuid'),
  v.transform((text) => text.toLowerCase()),
)

export type Uuidv4String = v.InferOutput<typeof uuidv4StringSchema>

/**
 * An e-mail address, trimmed and in lower case; a form passes its own sentences. Never valibot's
 * default: it quotes the address it refuses, and a message ends up in the error log.
 */
export function emailSchemaWithMessages(messages: { required?: string; invalid?: string } = {}) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.toLowerCase(),
    v.nonEmpty(messages.required ?? 'The email is required'),
    v.rfcEmail(messages.invalid ?? 'Invalid email'),
  )
}
export const emailSchema = emailSchemaWithMessages()
export type Email = v.InferOutput<typeof emailSchema>

/** A decimal number as text, as the server sends an amount to lose no digit on the way. */
export const decimalStringSchema = v.pipe(v.string(), v.decimal())
// at most 255 bytes: communities.url is a varchar(255), and the native AuthContext (shared-native)
// keeps issuer and audience in buffers of that size
export const urlSchema = v.pipe(
  v.string(),
  v.url('Invalid url'),
  v.maxBytes(255, 'Url longer than 255 bytes'),
)

export const uint32Schema = v.pipe(v.number(), v.gtValue(0), v.maxValue(4294967295))
/**
 * An unsigned 64-bit integer as a client sends it, in decimal digits - an e-mail code from a
 * link, say. Checked before `BigInt()`, which throws on anything else, reads a `0x` prefix
 * as hex and turns '' into 0n. Twenty digits are the most a BIGINT UNSIGNED has; a larger
 * value of that length gets through and matches nothing.
 */
export const uint64StringSchema = v.pipe(v.string(), v.digits(), v.maxLength(20))

/**
 * `schema`, optional, with a blank string - empty or only whitespace - taken as not given
 * (`null`) instead of being checked. For fields a client may send as '' when it means "none",
 * such as an absent optional route parameter (vue-router hands `/register/:code?` over as
 * `code: ''`). Anything else is checked by `schema` as usual, with its own messages.
 */
// The outer `optional` is what lets the key be left out of an object altogether: valibot
// decides that by the kind of schema a key has, not by what its type would accept.
export const blankAsNull = <TSchema extends v.GenericSchema>(schema: TSchema) =>
  v.optional(
    v.pipe(
      v.unknown(),
      v.transform((value) => (typeof value === 'string' && value.trim() === '' ? null : value)),
      v.nullish(schema),
    ),
  )
export const languageSchema = v.picklist(AVAILABLE_LOCALS)
// return default language on invalid language input
export const defaultLanguageSchema = v.fallback(languageSchema, DEFAULT_LANGUAGE)

export const nonNegativeIntegerSchema = v.pipe(v.number(), v.integer(), v.minValue(0))
export const integerSchema = v.pipe(v.number(), v.integer())
// integer > 0
export const positiveIntegerSchema = v.pipe(v.number(), v.integer(), v.gtValue(0))
// integer > 0, also as the text of a query string carries it
export const positiveIntegerTextSchema = v.pipe(
  v.union([v.number(), v.string()]),
  v.transform(Number),
  positiveIntegerSchema,
)

/**
 * What JSON writes as a text: a string, or an object that writes itself as one (`toJSON`: a Date,
 * a GradidoUnit, a Uuid). For the answer of a REST route: the server hands over its own objects.
 */
export const jsonTextSchema = v.union([
  v.string(),
  v.custom<{ toJSON(): string }>(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      'toJSON' in value &&
      typeof value.toJSON === 'function',
  ),
])

// whatever `new Date()` makes a date of: a Date, a timestamp, a date string
export const dateSchema = v.pipe(
  v.union([v.string(), v.date(), integerSchema]),
  v.transform((input) => new Date(input)),
  v.date(),
)

export const dateStringSchema = v.pipe(
  v.union([v.string('expect string type'), v.instance(Date, 'expect Date object')]),
  v.transform<string | Date, string>((input) => {
    if (input instanceof Date) {
      return input.toISOString()
    } else {
      return new Date(input).toISOString()
    }
  }),
)

export type DateStringInput = v.InferInput<typeof dateStringSchema>
export type DateString = v.InferOutput<typeof dateStringSchema>

export const locationPointSchema = v.object({
  type: v.literal('Point'),
  coordinates: v.pipe(v.array(v.number()), v.length(2)),
})

export type LocationPointInput = v.InferInput<typeof locationPointSchema>
export type LocationPoint = v.InferOutput<typeof locationPointSchema>
