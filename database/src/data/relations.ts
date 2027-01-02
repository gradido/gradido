import * as v from 'valibot'
import {
  CommunitiesSelect,
  ContributionMessageSelect,
  ContributionsSelect,
  UserContactSelect,
  UserSelect,
  userContactSelectSchema,
  userRoleSelectSchema,
  userSelectSchema,
} from '../schemas'

/**
 * A `users` row together with the address in force for it -- the shape almost everything
 * above the database means when it says "the user". The TypeORM entity carries the same
 * pair as `User` + `User.emailContact`, which is why the consumers of both take
 * `DbUser | User` while the translation is under way.
 *
 * ⚠️ The two spell the id differently: the entity has `gradidoID`, the row `gradidoId`.
 * Whoever accepts both reads it through `gradidoIdOf` rather than picking one.
 */
export type DbUser = UserSelect & {
  emailContact: UserContactSelect
}

export type DbUserContact = UserContactSelect & {
  user: UserSelect | null
}

/**
 * A member's full profile: a {@link DbUser} with their role row, null where they have none.
 * NativeUserRepository checks what the C++ side builds against it.
 */
export const fullUserSchema = v.object({
  ...userSelectSchema.entries,
  emailContact: userContactSelectSchema,
  role: v.nullable(userRoleSelectSchema),
})
export type DbFullUser = v.InferOutput<typeof fullUserSchema>

/** What {@link dbFindUserLoginByEmail} hands back: a {@link DbFullUser} plus the small
 * rendition of the member's picture, which the login answer needs and the row cannot carry.
 * Null where there is none. */
export type DbLoginUser = DbFullUser & {
  avatar: Buffer | null
}

/** A message of a contribution's thread; `user`, its author, only where the query joins it. */
export type DbContributionMessage = ContributionMessageSelect & { user?: UserSelect | null }

/** A contribution, with its member and its thread where the query loads them. */
export type DbContribution = ContributionsSelect & {
  user?: (UserSelect & { emailContact?: UserContactSelect }) | null
  messages?: DbContributionMessage[]
}

export type DbUserCommunity = UserSelect & {
  community: CommunitiesSelect
}
