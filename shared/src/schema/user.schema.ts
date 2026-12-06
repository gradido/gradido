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

// At least 8 characters, with a lower and an upper case letter, a digit and one other character,
// and no whitespace. One by one, so that the wallet's password field names each rule missed.
export const PASSWORD_MIN_CHARS = 8
export const PASSWORD_RULES = {
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  digit: /[0-9]/,
  specialCharacter: /[^a-zA-Z0-9 \t\n\r]/,
  noWhitespace: /^[^ \t\n\r]*$/,
}
export const passwordSchema = v.pipe(
  v.string(),
  v.check(
    (password) =>
      password.length >= PASSWORD_MIN_CHARS &&
      Object.values(PASSWORD_RULES).every((rule) => rule.test(password)),
    'Please enter a valid password with at least 8 characters, upper and lower case letters, at least one number and one special character, and no spaces!',
  ),
)

export const aliasSchema = v.pipe(
  v.string(),
  v.minLength(3, 'Given alias is too short'),
  v.maxLength(20, 'Given alias is too long'),
  v.regex(VALID_ALIAS_REGEX, 'Invalid characters in alias'),
  v.check((val) => !RESERVED_ALIAS.includes(val.toLowerCase()), 'Given alias is not allowed'),
)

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
export const firstNameSchema = v.pipe(
  v.string(),
  v.minLength(FIRST_NAME_MIN_CHARS, 'First name is too short'),
  v.maxLength(NAME_MAX_CHARS, 'First name is too long'),
)
// Off for now: VALID_NAME_REGEX would refuse about one in eight of today's names. Whether and
// how names are restricted is an open question of its own.
// v.regex(VALID_NAME_REGEX)

export const lastNameSchema = v.pipe(
  v.string(),
  v.minLength(LAST_NAME_MIN_CHARS, 'Last name is too short'),
  v.maxLength(NAME_MAX_CHARS, 'Last name is too long'),
)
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
