// AI-GENERATED — not an architecture reference
import { splitRecipient } from '@frontend/utils/gradidoAddress'
import { reachableCommunitiesResultSchema, userIdentifierSchema } from 'shared/browser'
import * as v from 'valibot'
import { findCommunity } from '@/data/Send.logic'
import { t } from '@/i18n'

const communitySchema = v.object({
  ...reachableCommunitiesResultSchema.item.entries,
  uuid: v.string(),
  name: v.nullish(v.string(), ''),
  description: v.nullish(v.string(), ''),
})
export type Community = v.InferOutput<typeof communitySchema>

/** The answer of GET /api/reachable-communities. */
export const reachableCommunitiesSchema = v.array(communitySchema)

export const recipientSchema = v.pipe(
  v.object({ user: v.object({ alias: v.nullish(v.string(), ''), gradidoID: v.string() }) }),
  v.transform(({ user }) => user),
)

/**
 * What is typed into the recipient field: a user name, a Gradido ID or an e-mail address, with a
 * community of those that can be reached in front of it (`community/name`) or not.
 */
export function recipientFieldSchema(communities: Community[]) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(() => t('form.validation.identifier.required')),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const parts = splitRecipient(dataset.value)
      if (!parts) {
        addIssue({ message: t('form.validation.identifier.formatError') })
        return NEVER
      }
      if (!v.is(userIdentifierSchema, parts.user)) {
        addIssue({ message: t('form.validation.identifier.typeError') })
        return NEVER
      }
      const community = parts.community ? findCommunity(communities, parts.community) : undefined
      if (parts.community && !community) {
        addIssue({ message: t('form.validation.identifier.communityIsReachable') })
        return NEVER
      }
      return { user: parts.user, community }
    }),
  )
}
