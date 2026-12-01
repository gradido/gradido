// AI-GENERATED — not an architecture reference
import {
  aliasSchema,
  guarantorCodeSchema,
  projectAliasSchema,
  redeemCodeSchema,
  uuidv4Schema,
} from 'shared/browser'
import * as v from 'valibot'

// What the address bar carries is somebody's input: a value of a shape none of these has is
// no part of the way, and the rest goes on without it.
const wayPart = <TSchema extends v.GenericSchema<string>>(schema: TSchema) =>
  v.fallback(v.optional(schema), undefined)

/** What a way into the wallet carries from page to page: the code of a link, and why one came. */
export const authWayAttrsSchema = v.pipe(
  v.object({
    code: wayPart(redeemCodeSchema),
    /** the community of a code that is another community's link */
    codeCommunityUuid: wayPart(uuidv4Schema),
    project: wayPart(projectAliasSchema),
    guarantor: wayPart(guarantorCodeSchema),
    /** who showed Gradido: their user name */
    referrer: wayPart(aliasSchema),
  }),
  // the community goes only with its code
  v.transform((way) => ({ ...way, codeCommunityUuid: way.code && way.codeCommunityUuid })),
)

export type AuthWayAttrs = v.InferInput<typeof authWayAttrsSchema>
