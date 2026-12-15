import * as v from 'valibot'
import { avatarDateSchema } from './picture.schema'
import { aliasSchema } from './user.schema'
import { uuidv4BinarySchema } from './uuid.schema'

// not in user.schema: its uuids are Uuid, and user.schema goes to the browser (shared/browser)
export const userPublicInfoSchema = v.object({
  alias: aliasSchema,
  gradidoId: uuidv4BinarySchema,
  communityUuid: uuidv4BinarySchema,
  avatarUpdatedAt: v.nullish(avatarDateSchema),
})

export type UserPublicInfoInput = v.InferInput<typeof userPublicInfoSchema>
export type UserPublicInfo = v.InferOutput<typeof userPublicInfoSchema>
