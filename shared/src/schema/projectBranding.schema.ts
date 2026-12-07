import * as v from 'valibot'
import { QUERY_BOOLEAN_WORDS } from './user.schema'

export const PROJECT_ALIAS_MIN_CHARS = 3
export const PROJECT_ALIAS_MAX_CHARS = 32

/**
 * The name of a project, as a link names it (`?project=`), in lower case: only characters a path
 * and a query carry as they are, so the name needs no encoding. A form passes its own sentences.
 */
export function projectAliasSchemaWithMessages(
  messages: { characters?: string; tooShort?: string; tooLong?: string; notAllowed?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.toLowerCase(),
    v.regex(/^[a-z0-9_-]+$/, messages.characters ?? 'Invalid characters in alias'),
    v.minLength(PROJECT_ALIAS_MIN_CHARS, messages.tooShort ?? 'Given alias is too short'),
    v.maxLength(PROJECT_ALIAS_MAX_CHARS, messages.tooLong ?? 'Given alias is too long'),
    // the wallet's router reads `?project=true` as a boolean, not as the name
    v.check(
      (alias) => !QUERY_BOOLEAN_WORDS.includes(alias),
      messages.notAllowed ?? 'Given alias is not allowed',
    ),
  )
}
export const projectAliasSchema = projectAliasSchemaWithMessages()

// will be auto-generated in future directly from Drizzle table schema
export const projectBrandingSchema = v.object({
  id: v.nullish(v.number()),
  name: v.string(),
  alias: projectAliasSchema,
  description: v.nullish(v.string()),
  spaceId: v.nullish(v.number()),
  spaceUrl: v.nullish(v.pipe(v.string(), v.url())),
  newUserToSpace: v.boolean(),
  logoUrl: v.nullish(v.pipe(v.string(), v.url())),
})

export type ProjectBranding = v.InferOutput<typeof projectBrandingSchema>
