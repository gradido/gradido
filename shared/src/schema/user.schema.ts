import * as v from 'valibot'
import { emailSchema, uuidv4Schema } from './base.schema'
import { avatarDateSchema } from './picture.schema'

// Kept beside the regex that enforces them, so a change to one is a change to the
// other in the same glance. Anything generating an alias has to respect both bounds.
export const ALIAS_MIN_CHARS = 3
export const ALIAS_MAX_CHARS = 20
export const VALID_ALIAS_REGEX = /^(?=.{3,20}$)[a-zA-Z0-9]+(?:[_-][a-zA-Z0-9]+?)*$/
// \p{L} = a character from every alphabet (latin, greek, cyrillic, etc.)
// first a character or ' is expected
// then all without the last a character, space, apostrophe or hyphen is expected
// last a character is expected
export const VALID_NAME_REGEX = /^[\p{L}'][ \p{L}'-_]*[\p{L}]$/u

/**
 * What Mithril's router reads out of a query as a boolean, never as the text (`?ref=true` is
 * `true`): an alias or a project's name such a link carries could not be read back.
 */
export const QUERY_BOOLEAN_WORDS = ['true', 'false']

export const RESERVED_ALIAS = [
  ...QUERY_BOOLEAN_WORDS,
  'admin',
  'email',
  'gast',
  'gdd',
  'gradido',
  'guest',
  'home',
  'root',
  'support',
  'temp',
  'tmp',
  'user',
  'usr',
  'var',
  'reserved',
  'undefined',
  'unknown',
]

export const PASSWORD_MIN_CHARS = 8
const PASSWORD_MESSAGE =
  'Please enter a valid password with at least 8 characters, upper and lower case letters, at least one number and one special character, and no spaces!'

/**
 * At least 8 characters, with a lower and an upper case letter, a digit and one other character,
 * and no whitespace. Each rule says what it misses in the sentence it is given; the server's one
 * sentence names them all.
 */
export function passwordSchemaWithMessages(
  messages: {
    lowercase?: string
    uppercase?: string
    digit?: string
    minimum?: string
    specialCharacter?: string
    noWhitespace?: string
  } = {},
) {
  // `^.*` as the one regex the rules were before: a letter, a digit or another character counts
  // only before the first line separator (U+2028, U+2029), which `.` does not pass
  return v.pipe(
    v.string(),
    v.regex(/^.*[a-z]/, messages.lowercase ?? PASSWORD_MESSAGE),
    v.regex(/^.*[A-Z]/, messages.uppercase ?? PASSWORD_MESSAGE),
    v.regex(/^.*[0-9]/, messages.digit ?? PASSWORD_MESSAGE),
    v.minLength(PASSWORD_MIN_CHARS, messages.minimum ?? PASSWORD_MESSAGE),
    v.regex(/^.*[^a-zA-Z0-9 \t\n\r]/, messages.specialCharacter ?? PASSWORD_MESSAGE),
    v.regex(/^[^ \t\n\r]*$/, messages.noWhitespace ?? PASSWORD_MESSAGE),
  )
}
export const passwordSchema = passwordSchemaWithMessages()

/** A user name; a form passes its own sentences. */
export function aliasSchemaWithMessages(
  messages: {
    tooShort?: string
    tooLong?: string
    characters?: string
    hyphens?: string
    notAllowed?: string
  } = {},
) {
  return v.pipe(
    v.string(),
    v.minLength(ALIAS_MIN_CHARS, messages.tooShort ?? 'Given alias is too short'),
    v.maxLength(ALIAS_MAX_CHARS, messages.tooLong ?? 'Given alias is too long'),
    v.regex(/^[a-zA-Z0-9_-]*$/, messages.characters ?? 'Invalid characters in alias'),
    // what is left to break by here: a hyphen or an underscore at an end, or beside another
    v.regex(VALID_ALIAS_REGEX, messages.hyphens ?? 'Invalid characters in alias'),
    v.check(
      (alias) => !RESERVED_ALIAS.includes(alias.toLowerCase()),
      messages.notAllowed ?? 'Given alias is not allowed',
    ),
  )
}
export const aliasSchema = aliasSchemaWithMessages()

export type Alias = v.InferOutput<typeof aliasSchema>

/**
 * A guarantor code as a member hands it out: the second it ends at, a point, and the sealed block
 * in base64url (backend, `GuarantorCode.logic`). Its shape only: the seal is the server's to open.
 */
export const GUARANTOR_CODE_SHAPE = /^(\d+)\.([A-Za-z0-9_-]{22})$/
export const guarantorCodeSchema = v.pipe(v.string(), v.regex(GUARANTOR_CODE_SHAPE))

// TODO: use this schemas in backend, think about case which currently not fullfil the regex
// (some user start there name with : )
export const FIRST_NAME_MIN_CHARS = 3
export const LAST_NAME_MIN_CHARS = 2
export const NAME_MAX_CHARS = 255

/** A first name; a form passes its own sentences. */
export function firstNameSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.nonEmpty(messages.required ?? 'First name is required'),
    v.minLength(FIRST_NAME_MIN_CHARS, messages.tooShort ?? 'First name is too short'),
    v.maxLength(NAME_MAX_CHARS, messages.tooLong ?? 'First name is too long'),
  )
}
export const firstNameSchema = firstNameSchemaWithMessages()
// Off for now: VALID_NAME_REGEX would refuse about one in eight of today's names. Whether and
// how names are restricted is an open question of its own.
// v.regex(VALID_NAME_REGEX)

/** A last name; a form passes its own sentences. */
export function lastNameSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.nonEmpty(messages.required ?? 'Last name is required'),
    v.minLength(LAST_NAME_MIN_CHARS, messages.tooShort ?? 'Last name is too short'),
    v.maxLength(NAME_MAX_CHARS, messages.tooLong ?? 'Last name is too long'),
  )
}
export const lastNameSchema = lastNameSchemaWithMessages()
// Off for now, see firstNameSchema.
// .regex(VALID_NAME_REGEX)

export const userIdentifierSchema = v.union([uuidv4Schema, aliasSchema, emailSchema])

export type UserIdentifier = v.InferOutput<typeof userIdentifierSchema>

export const userPublicInfoSchema = v.object({
  alias: aliasSchema,
  gradidoId: uuidv4Schema,
  communityUuid: uuidv4Schema,
  avatarUpdatedAt: v.nullish(avatarDateSchema),
})

export type UserPublicInfoInput = v.InferInput<typeof userPublicInfoSchema>
export type UserPublicInfo = v.InferOutput<typeof userPublicInfoSchema>
