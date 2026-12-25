// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/** A member of another community as searchForeignUsers lists them. */
const foreignUserSchema = v.object({
  userId: v.number(),
  gradidoID: v.string(),
  communityUuid: v.string(),
  communityName: v.nullable(v.string()),
  alias: v.string(),
  // only the older ones are stored with their name
  firstName: v.nullable(v.string()),
  lastName: v.nullable(v.string()),
  // when this server first heard of them
  createdAt: v.string(),
  // deleted on this server, by an administrator
  deletedAt: v.nullable(v.string()),
})

export type ForeignUser = v.InferOutput<typeof foreignUserSchema>

export const searchForeignUsersSchema = v.object({
  searchForeignUsers: v.object({
    userCount: v.number(),
    userList: v.array(foreignUserSchema),
  }),
})
