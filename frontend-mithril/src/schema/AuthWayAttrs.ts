// AI-GENERATED — not an architecture reference
import {
  aliasSchema,
  guarantorCodeSchema,
  projectAliasSchema,
  redeemCodeSchema,
  uuidv4StringSchema,
} from 'shared/browser'
import * as v from 'valibot'

// What the address bar carries is somebody's input: a value of a shape none of these has is
// no part of the way, and the rest goes on without it.
function wayPart<TSchema extends v.GenericSchema<string>>(schema: TSchema) {
  return v.fallback(v.optional(schema), undefined)
}

/** What a way into the wallet carries from page to page: the code of a link, and why one came. */
export const authWayAttrsSchema = v.pipe(
  v.object({
    code: wayPart(redeemCodeSchema),
    /** the community of a code that is another community's link */
    codeCommunityUuid: wayPart(uuidv4StringSchema),
    project: wayPart(projectAliasSchema),
    guarantor: wayPart(guarantorCodeSchema),
    /** who showed Gradido: their user name */
    referrer: wayPart(aliasSchema),
  }),
  // A guarantor code vouches alone: with a project or a link's code the server registers without
  // it (registerUser.context.ts). No address of ours carries both.
  v.check(
    (way) => !(way.guarantor && (way.project || way.code)),
    'a guarantor code comes alone, without a project or a link',
  ),
  // the community goes only with its code
  v.transform((way) => ({ ...way, codeCommunityUuid: way.code && way.codeCommunityUuid })),
)

export type AuthWayAttrs = v.InferInput<typeof authWayAttrsSchema>
