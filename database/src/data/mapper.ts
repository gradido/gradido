import * as v from 'valibot'
import { User, UserContact, UserRole } from '../entity'
import { dbFindCommunityByUuid, getHomeCommunityDrizzle } from '../queries'
import {
  CommunitiesSelect,
  UserSelect,
  userContactSelectSchema,
  userRoleSelectSchema,
  userSelectSchema,
} from '../schemas'
import { DbFullUser, DbLoginUser, DbUserCommunity } from './relations'

// TypeORM reads a bigint column as decimal text (bigNumberStrings in AppDatabase), the row carries bigint.
const bigintText = v.nullable(
  v.pipe(
    v.union([v.string(), v.bigint()]),
    v.transform((text) => BigInt(text)),
  ),
)
const legacyUserSchema = v.object({ ...userSelectSchema.entries, password: bigintText })
const legacyContactSchema = v.object({
  ...userContactSelectSchema.entries,
  emailVerificationCode: bigintText,
  changeVetoCode: bigintText,
})

export function typeOrmUserToUserSelect(user: User): UserSelect {
  return {
    ...v.parse(legacyUserSchema, {
      ...user,
      gradidoId: user.gradidoID,
      hideAmountGdd: user.hideAmountGDD,
      hideAmountGdt: user.hideAmountGDT,
    }),
  }
}

/**
 * A TypeORM `User` loaded with `emailContact` and `userRole`, as the API hands the member of a
 * request to legacy code, in the shape {@link dbFindUserLoginByEmail} answers.
 */
export function typeOrmUserToDbLoginUser(user: User, avatar?: Buffer): DbLoginUser {
  return {
    // the three fields the entity spells differently from the row
    ...typeOrmUserToUserSelect(user),
    emailContact: v.parse(legacyContactSchema, user.emailContact),
    role: v.parse(v.nullable(userRoleSelectSchema), user.userRole),
    avatar: avatar ?? null,
  }
}

// as TypeORM reads a bigint column: decimal text (bigNumberStrings in AppDatabase)
const bigintToText = (value: bigint | null): string | null =>
  value === null ? null : String(value)

/**
 * The way back: a {@link DbFullUser} as TypeORM would have loaded the same member with
 * `emailContact` and `userRole` -- entity instances, the entity's spellings, bigints as text --
 * for legacy code that still takes the entity (the request's `context.user`).
 */
export function fullUserToTypeOrmUser(user: DbFullUser): User {
  const { gradidoId, hideAmountGdd, hideAmountGdt, password, emailContact, role, ...columns } = user
  return Object.assign(new User(), {
    ...columns,
    // the fields the entity spells differently from the row
    gradidoID: gradidoId,
    hideAmountGDD: hideAmountGdd,
    hideAmountGDT: hideAmountGdt,
    password: bigintToText(password),
    emailContact: Object.assign(new UserContact(), {
      ...emailContact,
      emailVerificationCode: bigintToText(emailContact.emailVerificationCode),
      changeVetoCode: bigintToText(emailContact.changeVetoCode),
    }),
    userRole: role && Object.assign(new UserRole(), role),
  })
}

export async function typeOrmUserToDbUserCommunity(user: User): Promise<DbUserCommunity> {
  let userCom: CommunitiesSelect | null = await getHomeCommunityDrizzle()
  if (!user.communityUuid.equals(userCom.communityUuid)) {
    userCom = await dbFindCommunityByUuid(user.communityUuid)
    if (!userCom) {
      throw new Error(`Missing community of foreign user: ${user.id}`)
    }
  }
  return {
    ...typeOrmUserToUserSelect(user),
    community: userCom,
  }
}
export async function typeOrmLocalUserToDbUserCommunity(user: User): Promise<DbUserCommunity> {
  if (user.foreign) {
    throw new Error(`don't call with foreign user`)
  }
  return {
    ...typeOrmUserToUserSelect(user),
    community: await getHomeCommunityDrizzle(),
  }
}
