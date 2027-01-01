// AI-GENERATED — not an architecture reference
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  getColumns,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  ne,
  or,
  type SQL,
  sql,
} from 'drizzle-orm'

import { alias as aliasedTable, type BuildAliasTable, unionAll } from 'drizzle-orm/mysql-core'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { getLogger } from 'log4js'
import {
  aliasSchema,
  ContactOrigin,
  Email,
  emailSchema,
  FirstCreationStatus,
  GradidoUnit,
  Order,
  PasswordEncryptionType,
  Result,
  searchWords,
  UserPublicInfo,
  Uuid,
  VoidResult,
} from 'shared'
import * as v from 'valibot'
import { DrizzleTransaction, drizzleDb, prepared } from '../AppDatabase'
import { DbFullUser, DbLoginUser, DbUser } from '../data'
import { AccountState, ASSIGNABLE_ROLE_NAMES, EventType } from '../enum'
import {
  DBDuplicateEntryError,
  DBInsertFailed,
  DBNotFoundError,
  isDuplicateEntry,
} from '../errorTypes'
import { AuthUser } from '../repositories'
import {
  communitiesTable,
  eventsTable,
  transactionsTable,
  UserInsert,
  UserSelect,
  userAliasesTable,
  userAvatarsTable,
  userContactsTable,
  userRolesTable,
  usersTable,
} from '../schemas/drizzle.schema'
import { getHomeCommunityDrizzle } from './communities'
import { countFields, countsOfRow, rowsFrom, WeeklyCount, weekStartOf } from './figureCounts'
import { LOG4JS_QUERIES_CATEGORY_NAME } from './index'
import { dbFindAliasOwner } from './userAliases'

// Drizzle only. The `users` queries still on TypeORM live in `./user.typeorm` until they
// are translated.
//
// Wherever TypeORM read `users` as its main table it added `deleted_at IS NULL` on its own
// (the entity has a `@DeleteDateColumn`); Drizzle adds nothing, so the translations below
// spell that condition out.
//
const userInsertFailed = (row: UserInsert) => new DBInsertFailed<UserInsert>('users', row)

/**
 * Everything the login needs about the member signing in, in one round trip.
 *
 * "In one round trip" is the reason this query exists rather than four. The login is the
 * one request path every member and every test takes, and it used to walk it four times
 * over: the user row, the role, the contact, and the avatar each on their own. The joins
 * below are cheap -- one row by a unique address, 0..1 role, 0..1 avatar -- and the
 * picture rides along so the wallet can show a member their own face on the first screen
 * instead of initials until some later query happens to refill it.
 *
 * ⛔ Deleted accounts INCLUDED, deliberately, and this one must not grow a
 * `deleted_at IS NULL`. The caller answers a deleted account exactly like an unknown
 * address (CWE-203: the answer must not confirm that an account exists), but it still has
 * to KNOW which of the two it met -- to log it as what it is. Everything the caller must
 * refuse -- deletion, an unconfirmed address, a missing password -- is checked there, on
 * the row this hands back.
 *
 * The address is matched on `user_contacts`, not on `users`: `users.email_id` names the
 * address that is IN FORCE, so someone who changed their address signs in with the new
 * one and not with an old row that still carries their name.
 *
 * Every join is 0..1 by shape: the address by `user_contacts.email` (UNIQUE), the role by
 * `user_roles.user_id` (UNIQUE since migration 0135), the picture by `user_avatars.user_id`
 * (primary key). More than one row can only mean two `users` rows naming the same address
 * row through `email_id` -- a broken state, refused rather than resolved, because picking
 * one would sign somebody in as whichever member the database reached first.
 */
export async function dbFindUserLoginByEmail(
  email: string,
): Promise<Result<DbLoginUser, DBNotFoundError>> {
  const rows = await drizzleDb()
    .select({
      ...getColumns(usersTable),
      role: userRolesTable,
      emailContact: userContactsTable,
      avatar: userAvatarsTable.avatarSmall,
    })
    .from(usersTable)
    // 0..1 by shape: user_roles.user_id is UNIQUE (migration 0135).
    .leftJoin(userRolesTable, eq(usersTable.id, userRolesTable.userId))
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    // 0..1 by shape: user_avatars is keyed by user_id.
    .leftJoin(userAvatarsTable, eq(usersTable.id, userAvatarsTable.userId))
    .where(eq(userContactsTable.email, email))

  if (!rows.length) {
    return { success: false, error: new DBNotFoundError('user_contacts', `email: ${email}`) }
  }
  if (rows.length > 1) {
    throw new DBDuplicateEntryError('users by email_id', 'email', email)
  }
  return {
    success: true,
    value: rows[0],
  }
}

/**
 * The member account which belong to this email, or null.
 *
 * ⛔ Deleted accounts INCLUDED, deliberately: a deleted member still holds their address - the
 * row stays, and `user_contacts.email` is unique - so a registration with it has to find them
 * and answer as for any taken address, instead of colliding on the insert.
 *
 * ⛔ The address in force only (`users.email_id`): a change somebody typed in and never
 * confirmed is a second contact row of theirs, and it makes them nobody's account for that
 * address - a registration with it releases that row (RegisterUser.role).
 */
export async function dbFindUserByEmail(
  email: Email,
  withDeleted = false,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<UserSelect | null> {
  const rows = await tx
    .select({ ...getColumns(usersTable) })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        eq(userContactsTable.email, email),
        withDeleted
          ? undefined
          : and(isNull(usersTable.deletedAt), isNull(userContactsTable.deletedAt)),
      ),
    )
  return rows[0] ? rows[0] : null
}

export async function dbFindUserById(
  userId: number,
  withDeleted = false,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<UserSelect | null> {
  const rows = await tx
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.id, userId), withDeleted ? undefined : isNull(usersTable.deletedAt)))

  return rows[0] ? rows[0] : null
}

export async function dbFindUserWithContactById(
  userId: number,
  withDeleted = false,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<DbUser | null> {
  const rows = await tx
    .select({
      ...getColumns(usersTable),
      emailContact: userContactsTable,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        eq(usersTable.id, userId),
        withDeleted
          ? undefined
          : and(isNull(usersTable.deletedAt), isNull(userContactsTable.deletedAt)),
      ),
    )

  return rows[0] ?? null
}

export async function dbFindUserWithContactByEmail(
  email: Email,
  withDeleted = false,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<DbUser | null> {
  const rows = await tx
    .select({
      ...getColumns(usersTable),
      emailContact: userContactsTable,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        eq(userContactsTable.email, email),
        withDeleted
          ? undefined
          : and(isNull(usersTable.deletedAt), isNull(userContactsTable.deletedAt)),
      ),
    )

  return rows[0] ?? null
}

/** Names the address a member is reached at: `users.email_id`. */
export async function dbUpdateUserEmailId(
  userId: number,
  emailId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await tx.update(usersTable).set({ emailId }).where(eq(usersTable.id, userId))
}

export async function dbInsertUser(
  user: UserInsert,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<Result<number, DBInsertFailed<UserInsert> | DBDuplicateEntryError>> {
  try {
    const rows = await tx.insert(usersTable).values(user)
    const firstRow = rows[0]
    if (firstRow && firstRow.affectedRows === 1) {
      return { success: true, value: firstRow.insertId }
    }
    return { success: false, error: userInsertFailed(user) }
  } catch (error) {
    // A gradido id that is taken already: the caller draws a new one.
    if (isDuplicateEntry(error)) {
      return {
        success: false,
        error: new DBDuplicateEntryError(
          'users',
          'gradido_id,community_uuid',
          user.gradidoId.toString(),
        ),
      }
    }
    throw error
  }
}

/*
 * Find user by gradido id, assuming that there should be normally no collision between gradido ids from different communities
 * but this function handle this nearly impossible case nevertheless.
 * With communityIdentifier on collision, it will retry with community identifier, without it will return DBDuplicateEntryError
 */
export async function dbFindUserByGradidoId(
  gradidoId: Uuid,
  communityUuid?: Uuid,
  withDeleted = false,
): Promise<Result<UserSelect, DBNotFoundError | DBDuplicateEntryError>> {
  let rows = await drizzleDb()
    .select()
    .from(usersTable)
    .where(
      and(
        eq(usersTable.gradidoId, gradidoId),
        withDeleted ? undefined : isNull(usersTable.deletedAt),
      ),
    )
  if (rows.length === 1) {
    if (communityUuid && !rows[0].communityUuid.equals(communityUuid)) {
      return {
        success: false,
        error: new DBNotFoundError(
          'users',
          `gradido_id = ${gradidoId} AND communityUuid = ${communityUuid}`,
        ),
      }
    }
    return { success: true, value: rows[0] }
  }
  if (!rows.length) {
    return { success: false, error: new DBNotFoundError('users', `gradido_id = ${gradidoId}`) }
  }
  if (communityUuid) {
    rows = await drizzleDb()
      .select()
      .from(usersTable)
      .where(
        and(
          eq(usersTable.gradidoId, gradidoId),
          eq(usersTable.communityUuid, communityUuid),
          withDeleted ? undefined : isNull(usersTable.deletedAt),
        ),
      )
    if (rows.length === 1) {
      return { success: true, value: rows[0] }
    } else {
      return { success: false, error: new DBNotFoundError('users', `gradido_id = ${gradidoId}`) }
    }
  }
  return {
    success: false,
    error: new DBDuplicateEntryError('users', 'gradido_id', gradidoId.toString()),
  }
}

/**
 * The signed-in member of a session token, their role row and their address's confirmation, in
 * one statement and nothing more: what a route needs that checks a right without the whole user
 * (backend authGuard). A home member not deleted, like isAuthorized loads; null for anybody else.
 * Every home member has an address: registering writes both in one transaction.
 */
export async function dbFindAuthUserByGradidoId(
  gradidoId: Uuid,
  tx?: DrizzleTransaction,
): Promise<AuthUser | null> {
  const [row] = await prepared((tx) => {
    const gradidoId = sql.placeholder('gradidoId')
    return tx
      .select({
        id: usersTable.id,
        role: userRolesTable.role,
        supportDuty: userRolesTable.supportDuty,
        creationAllowed: usersTable.creationAllowed,
        emailChecked: userContactsTable.emailChecked,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .innerJoin(userContactsTable, eq(userContactsTable.id, usersTable.emailId))
      .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
      .where(
        and(
          eq(usersTable.gradidoId, gradidoId),
          eq(usersTable.foreign, false),
          isNull(usersTable.deletedAt),
        ),
      )
      .limit(1)
  }, tx).execute({ gradidoId })
  if (row) {
    return { ...row, supportDuty: row.supportDuty ?? false }
  }
  return null
}

/**
 * The signed-in member's full profile: the row with the address in force and the role row (null
 * without one), in one statement. A home member not deleted; null for anybody else, a foreign
 * member included -- nobody signs in as a cached copy of another community's member. Read through
 * `UserRepository.findFullUserByGradidoId`, whose native twin answers the same.
 */
export async function dbFindFullUserByGradidoId(
  gradidoId: Uuid,
  tx?: DrizzleTransaction,
): Promise<DbFullUser | null> {
  const [row] = await prepared((tx) => {
    const gradidoId = sql.placeholder('gradidoId')
    return (
      tx
        .select({
          ...getColumns(usersTable),
          emailContact: userContactsTable,
          role: userRolesTable,
        })
        .from(usersTable)
        .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
        // 0..1 by shape: user_roles.user_id is UNIQUE (migration 0135).
        .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
        .where(
          and(
            eq(usersTable.gradidoId, gradidoId),
            eq(usersTable.foreign, false),
            isNull(usersTable.deletedAt),
            isNull(userContactsTable.deletedAt),
          ),
        )
        .limit(1)
    )
  }, tx).execute({ gradidoId })
  return row ?? null
}

/**
 * The full profile of a home member by id, for somebody who is not signed in but acts through a
 * stored id (the first-creation signer). Null for a foreign member. `withDeleted` finds a deleted
 * account too: the caller decides what that means.
 */
export async function dbFindFullUserById(
  userId: number,
  withDeleted = false,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<DbFullUser | null> {
  const [row] = await tx
    .select({
      ...getColumns(usersTable),
      emailContact: userContactsTable,
      role: userRolesTable,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    // 0..1 by shape: user_roles.user_id is UNIQUE (migration 0135).
    .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
    .where(
      and(
        eq(usersTable.id, userId),
        eq(usersTable.foreign, false),
        withDeleted
          ? undefined
          : and(isNull(usersTable.deletedAt), isNull(userContactsTable.deletedAt)),
      ),
    )
  return row ?? null
}

/**
 * Turns the identifier into the condition `find` reads the member with, so each caller selects
 * only what it needs. An address counts only once it is confirmed, and an earlier alias still
 * leads to its owner.
 */
async function dbFindByIdentifier<T>(
  identifier: string | Uuid,
  find: (condition: SQL) => Promise<T | null>,
): Promise<T | null> {
  const gradidoId = identifier instanceof Uuid ? identifier : Uuid.fromString(identifier)
  if (gradidoId?.isV4()) {
    return find(eq(usersTable.gradidoId, gradidoId))
  }
  const email = v.safeParse(emailSchema, identifier)
  if (email.success) {
    // Over `users.email_id`: a member keeps a confirmed row for every address they ever held,
    // and only the one in force leads to them. Whether a FORMER address should still lead to its
    // owner - the way a former alias does below - is a product question, not this one's to settle.
    const confirmedContact = drizzleDb()
      .select({ id: userContactsTable.id })
      .from(userContactsTable)
      .where(
        and(
          eq(userContactsTable.email, email.output),
          eq(userContactsTable.emailChecked, true),
          isNull(userContactsTable.deletedAt),
        ),
      )
    return find(eq(usersTable.emailId, confirmedContact))
  }
  const alias = v.safeParse(aliasSchema, identifier)
  if (alias.success) {
    const found = await find(eq(usersTable.alias, alias.output))
    if (found) {
      return found
    }
    // Not a current name - but an earlier one still leads to its owner, which is what keeps a
    // printed card working after a rename. Only local members have rows there.
    const owner = await dbFindAliasOwner(alias.output)
    return owner ? find(eq(usersTable.id, owner.userId)) : null
  }
  // does not happen often, so the logger is created only here
  getLogger(`${LOG4JS_QUERIES_CATEGORY_NAME}.user.dbFindByIdentifier`).warn(
    'Unknown identifier type',
    identifier,
  )
  return null
}

/**
 * The member the identifier names, null for a deleted one.
 *
 * @param identifier gradido id, alias or email of the member
 * @param communityUuid the member's community; without it only local members are found
 */
export async function dbFindUserByIdentifier(
  identifier: string | Uuid,
  communityUuid?: Uuid,
): Promise<UserSelect | null> {
  return dbFindByIdentifier(identifier, async (condition) => {
    const rows = await drizzleDb()
      .select()
      .from(usersTable)
      .where(
        and(
          condition,
          communityUuid
            ? eq(usersTable.communityUuid, communityUuid)
            : eq(usersTable.foreign, false),
          isNull(usersTable.deletedAt),
        ),
      )
    return rows[0] ?? null
  })
}

/** The local member the identifier names, with the address in force; null if either is deleted. */
export async function dbFindLocalUserWithContactByIdentifier(
  identifier: string | Uuid,
): Promise<DbUser | null> {
  return dbFindByIdentifier(identifier, async (condition) => {
    const rows = await drizzleDb()
      .select({ ...getColumns(usersTable), emailContact: userContactsTable })
      .from(usersTable)
      .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
      .where(
        and(
          condition,
          eq(usersTable.foreign, false),
          isNull(usersTable.deletedAt),
          isNull(userContactsTable.deletedAt),
        ),
      )
    return rows[0] ?? null
  })
}

/**
 * The `users` rows for a set of ids, in one query -- how a list resolves its local
 * counterparties. `withDeleted`: a booking keeps naming a member whose account is gone
 * (AS-009 leaves them the name and takes the picture), so the lists pass true.
 */
export async function dbFindUsersByIds(
  userIds: number[],
  withDeleted = false,
): Promise<UserSelect[]> {
  if (userIds.length === 0) {
    return []
  }
  return drizzleDb()
    .select()
    .from(usersTable)
    .where(
      and(inArray(usersTable.id, userIds), withDeleted ? undefined : isNull(usersTable.deletedAt)),
    )
}

/**
 * The members of this community with these ids, each with the address in force. Without deleted
 * accounts; a member of another community has no address here and is left out.
 */
export async function dbFindUsersWithEmailContactByIds(userIds: number[]): Promise<DbUser[]> {
  if (userIds.length === 0) {
    return []
  }
  return drizzleDb()
    .select({
      ...getColumns(usersTable),
      emailContact: userContactsTable,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        inArray(usersTable.id, userIds),
        isNull(usersTable.deletedAt),
        isNull(userContactsTable.deletedAt),
      ),
    )
}

export async function dbIsHomeCommunityUserExistByUuid(gradidoId: Uuid): Promise<boolean> {
  const rows = await drizzleDb()
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.foreign, false),
        eq(usersTable.gradidoId, gradidoId),
        isNull(usersTable.deletedAt),
      ),
    )
  return rows.length === 1
}

/**
 * Holds the member's row under a write lock until the caller's transaction ends: the next
 * registration this member vouches for waits here until the one before it is stored.
 *
 * ⛔ Has to be the first statement of its transaction. Under REPEATABLE READ the first plain
 * read fixes what the transaction sees: read before the lock, a request that waited would go
 * on counting the state from before the one it waited for.
 */
export async function dbLockUserRowDrizzle(userId: number, tx: DrizzleTransaction): Promise<void> {
  await tx.execute(sql`
        SELECT id
        FROM ${usersTable}
        WHERE id = ${userId}
        FOR UPDATE
    `)
}

// referrerId is userId from person which is the referrer of all this unconfirmed accounts
export async function dbCountUnconfirmedVouchedAccounts(
  referrerId: number,
  tx?: DrizzleTransaction | MySql2Database,
): Promise<number> {
  if (!tx) {
    tx = drizzleDb()
  }
  const rows = await tx
    .select({ count: count() })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.referrerId, referrerId),
        eq(usersTable.accountState, AccountState.PARTLY_ACTIVATED_GUARANTOR),
      ),
    )
  return rows[0]?.count ?? 0
}

/** One unconfirmed account a member vouches for, as the member sees it (E-020). */
export type UnconfirmedVouchedAccount = Pick<
  UserSelect,
  'id' | 'firstName' | 'lastName' | 'alias' | 'createdAt'
>

/**
 * The accounts a member vouches for that can act without a mailbox (E-018, E-019): the member
 * is their referrer and they are PARTLY_ACTIVATED_GUARANTOR - opened at a table, address not
 * confirmed, not deleted. No time window - an account from months ago counts until it
 * confirms or support deletes it. Oldest first. The list on the member's "show it to your
 * friends" page (E-020).
 */
export async function dbFindUnconfirmedVouchedAccounts(
  referrerId: number,
): Promise<UnconfirmedVouchedAccount[]> {
  return drizzleDb()
    .select({
      id: usersTable.id,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      alias: usersTable.alias,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.referrerId, referrerId),
        eq(usersTable.accountState, AccountState.PARTLY_ACTIVATED_GUARANTOR),
        isNull(usersTable.deletedAt),
      ),
    )
    .orderBy(asc(usersTable.createdAt), asc(usersTable.id))
}

/**
 * Whether an account was registered through this redeem link of the member already: one of
 * the accounts they brought carries the event of that registration, `USER_REGISTER_REDEEM`
 * with the link (RegisterUserFromTransactionLinkRole writes both, the referrer and the event).
 * A redeem link vouches for one account only, so this is asked before it does.
 *
 * Asked for the link, whoever registered: an account opened with a password counts, one opened
 * the way through the mail counts, and one that was deleted since still counts.
 *
 * `events` has no index on the link, so the way in is the member: `idx_users_referrer_id`
 * finds the accounts they brought - a handful -, and the index of migration 0122
 * (`type`, `affected_user_id`, `created_at`) each one's registration event.
 */
export async function dbHasGuestRegisteredByLink(
  referrerId: number,
  transactionLinkId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<boolean> {
  const rows = await tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .innerJoin(
      eventsTable,
      and(
        eq(eventsTable.type, EventType.USER_REGISTER_REDEEM),
        eq(eventsTable.affectedUserId, usersTable.id),
      ),
    )
    .where(
      and(
        eq(usersTable.referrerId, referrerId),
        eq(eventsTable.involvedTransactionLinkId, transactionLinkId),
      ),
    )
    .limit(1)
  return rows.length !== 0
}

/**
 * The `users` rows carrying these pairs -- id, the pair as the row spells it, alias and
 * deletion mark -- for a list of people known by their pair alone (the chat's conversation
 * members). Deleted members included (a booking keeps naming a member whose account is
 * gone), and members of other communities the federation stored; a pair without a row is simply not in
 * the answer. At most one row per pair: `uuid_key` (migration 0073).
 *
 * ⛔ The pairs go in as PARAMETERS, and that is the reason this is a query of its own rather
 * than a join. `users` and the chat tables do not share a collation everywhere (the database
 * CI has `users` in utf8mb4_general_ci, the chat tables are created utf8mb4_unicode_ci), and
 * comparing two columns of different collations is an error ("Illegal mix of collations").
 * A parameter takes the collation of the column it is compared with -- so this compares the
 * way `users` compares, case-insensitively either way, and `uuid_key` stays usable.
 */
export async function dbSelectUsersByUuids(
  pairs: { communityUuid: Uuid; gradidoId: Uuid }[],
): Promise<
  {
    id: number
    communityUuid: Uuid
    gradidoId: Uuid
    alias: string | null
    deletedAt: Date | null
  }[]
> {
  if (pairs.length === 0) {
    return []
  }
  return drizzleDb()
    .select({
      id: usersTable.id,
      communityUuid: usersTable.communityUuid,
      gradidoId: usersTable.gradidoId,
      alias: usersTable.alias,
      deletedAt: usersTable.deletedAt,
    })
    .from(usersTable)
    .where(
      or(
        ...pairs.map((pair) =>
          and(
            eq(usersTable.gradidoId, pair.gradidoId),
            eq(usersTable.communityUuid, pair.communityUuid),
          ),
        ),
      ),
    )
}

/**
 * Files a member of another community this server holds no row for: `foreign`, the pair and
 * the alias, nothing else. It is the row the receiving side of a transfer files for its sender
 * (federation's `storeForeignUser`), filed here for a chat message that arrives before any
 * transfer did (E-034). The alias is part of the row from the start - `users.alias` is NOT NULL
 * (migration 0164) - and `dbUpdateForeignUserAlias` brings an existing row up to date.
 *
 * Hands back the id of the foreign row that holds the pair afterwards. A pair that is on file
 * already gets the alias sent, so two first messages arriving at once end up with one row.
 * An alias another row of that community holds (`alias_key`) is not taken from it:
 * DBDuplicateEntryError. An alias stays its member's for good, so that community broke the rule.
 */
export async function dbUpsertForeignUser(
  member: UserPublicInfo,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<Result<number, DBInsertFailed<Partial<UserSelect>> | DBDuplicateEntryError>> {
  if (member.communityUuid.equals((await getHomeCommunityDrizzle()).communityUuid)) {
    throw new Error('Try to feed a home community user to a foreign user function')
  }
  const row = {
    foreign: true,
    accountState: AccountState.FOREIGN,
    communityUuid: member.communityUuid,
    gradidoId: member.gradidoId,
    alias: member.alias,
  }
  try {
    const rows = await tx
      .insert(usersTable)
      .values(row)
      .onDuplicateKeyUpdate({
        set: {
          // without LAST_INSERT_ID the insert id is 0 where the alias did not change either
          id: sql`IF(gradido_id = VALUES(gradido_id), LAST_INSERT_ID(id), id)`,
          alias: sql`IF(gradido_id = VALUES(gradido_id), VALUES(alias), alias)`,
        },
      })
      .$returningId()
    if (!rows[0]) {
      return { success: false, error: new DBInsertFailed('users', row) }
    }
    if (!rows[0].id) {
      return { success: false, error: new DBDuplicateEntryError('users', 'alias', member.alias) }
    }
    return { success: true, value: rows[0].id }
  } catch (err) {
    if (isDuplicateEntry(err)) {
      return { success: false, error: new DBDuplicateEntryError('users', 'alias', member.alias) }
    }
    throw err
  }
}

/**
 * Brings the alias of a member of another community up to date, as the receiving side of a
 * transfer does (federation's `storeForeignUser`). Only a foreign row is written: the condition
 * names `foreign`, and a row of this community comes back as DBNotFoundError, unchanged.
 *
 * An alias another row of that community holds (`alias_key` is alias + community) comes back as
 * DBDuplicateEntryError, and the row keeps the alias it had. An alias stays its member's for good,
 * so that community broke the rule. Writing the alias it has already is a success: mysql2 connects with
 * FOUND_ROWS, so `affectedRows` counts the matched row.
 */
export async function dbUpdateForeignUserAlias(
  id: number,
  alias: string,
): Promise<VoidResult<DBNotFoundError | DBDuplicateEntryError>> {
  try {
    const result = await drizzleDb()
      .update(usersTable)
      .set({ alias })
      .where(and(eq(usersTable.id, id), eq(usersTable.foreign, true)))
    const firstRow = result[0]
    if (firstRow && firstRow.affectedRows === 1) {
      return { success: true }
    }
    return { success: false, error: new DBNotFoundError('users', `id = ${id} and foreign`) }
  } catch (error) {
    if (isDuplicateEntry(error)) {
      return { success: false, error: new DBDuplicateEntryError('users', 'alias_key', alias) }
    }
    throw error
  }
}

/**
 * Forget that the GMS holds a copy of this member - because it has just been removed.
 *
 * Nothing else ever clears this flag: it is only ever set, by the run that publishes a
 * member. A member who withdrew their consent would therefore keep counting as
 * registered, and the paths that re-register a member before publishing anything of
 * theirs would skip that step and write against a member the GMS no longer knows.
 */
export async function dbClearGmsRegistration(userId: number): Promise<VoidResult<DBNotFoundError>> {
  const result = await drizzleDb()
    .update(usersTable)
    .set({ gmsRegistered: false, gmsRegisteredAt: null })
    .where(eq(usersTable.id, userId))

  const firstRow = result[0]
  if (firstRow && firstRow.affectedRows === 1) {
    return { success: true }
  }
  return { success: false, error: new DBNotFoundError('users', `id = ${userId}`) }
}

/**
 * Moves a member's first creation from `expected` to `next` -- a state-machine step, not a
 * plain update (FirstCreation.context.ts). The WHERE on the current value is what makes a
 * late writer harmless: a model answer that arrives after the row has already moved to
 * IN_REVIEW finds nothing to update and gets DBNotFoundError, which is the expected outcome
 * there. `expected` null is the member who has not started: the step that claims the
 * process, and two tabs saving at once are decided by it rather than by a lock.
 */
export async function dbUpdateUserFirstCreationStatus(
  userId: number,
  expected: FirstCreationStatus | null,
  next: FirstCreationStatus,
): Promise<VoidResult<DBNotFoundError>> {
  const result = await drizzleDb()
    .update(usersTable)
    .set({ firstCreationStatus: next })
    .where(
      and(
        eq(usersTable.id, userId),
        expected === null
          ? isNull(usersTable.firstCreationStatus)
          : eq(usersTable.firstCreationStatus, expected),
      ),
    )
  const firstRow = result[0]
  if (firstRow && firstRow.affectedRows === 1) {
    return { success: true }
  }
  return {
    success: false,
    error: new DBNotFoundError('users', `id = ${userId} AND first_creation_status = ${expected}`),
  }
}

/**
 * Is this name spoken for by somebody other than `userId`? Two places can hold it, asked in
 * one round trip: the current alias of a local member, and every name a member owns in
 * `user_aliases` - a name somebody left behind stays theirs, so it stays blocked, except for
 * its own owner, who may take it back. Both columns compare case-insensitively.
 */
export async function aliasExists(
  alias: string,
  userId?: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<boolean> {
  // Only local users count. Aliases are unique per community, not globally: migration
  // 0073 dropped the global UNIQUE on users.alias in favour of UNIQUE(alias, community_uuid).
  // Rows with foreign = 1 are cached copies of members of other communities, so an alias
  // held there must not block a member of this one. Deleted members do count: the unique
  // key knows no soft delete, so their alias would be refused on write anyway.
  const heldAsCurrent = tx
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.alias, alias),
        eq(usersTable.foreign, false),
        userId === undefined ? undefined : ne(usersTable.id, userId),
      ),
    )
  const heldAsOwned = tx
    .select({ id: userAliasesTable.userId })
    .from(userAliasesTable)
    .where(
      and(
        eq(userAliasesTable.alias, alias),
        userId === undefined ? undefined : ne(userAliasesTable.userId, userId),
      ),
    )
  const rows = await unionAll(heldAsCurrent, heldAsOwned).limit(1)
  return rows.length > 0
}

export async function dbLocalUserGradidoIdExist(
  gradidoId: Uuid,
  tx?: DrizzleTransaction | MySql2Database,
): Promise<boolean> {
  if (!tx) {
    tx = drizzleDb()
  }
  const rows = await tx
    .select({ count: count(usersTable.id) })
    .from(usersTable)
    .where(and(eq(usersTable.gradidoId, gradidoId), eq(usersTable.foreign, false)))
  return rows[0] ? rows[0].count > 0 : false
}
/**
 * The REAL names of the moderators behind a contribution -- who changed it, who moderated
 * it, who closed it. Its one caller is the admin contribution list.
 *
 * ⛔ The real name here is a decision, not an oversight, and it survived the round that
 * took real names out of everything a third party reads (NU-021/KLAR-09). This column is
 * not read by a member about another member; it is read by a moderator about a colleague,
 * and somebody who declined a contribution has to be a person the next moderator can go
 * and ask. An alias would cost exactly that, and for colleagues without one it would put
 * a 36-character identifier in a 500-row table. (Bernd, 26.08.2026.)
 *
 * So: if a later round is tempted to "fix" this the way the mails were fixed -- it was
 * looked at, and this is the answer. What must not happen is the reverse: this function
 * must not grow a second caller that shows the result to MEMBERS. Everything on that side
 * hands out `users.alias`.
 */
export async function findUserNamesByIds(userIds: number[]): Promise<Map<number, string>> {
  const users = await drizzleDb()
    // No `alias`: it was selected and never read, which made this function look like it
    // was about to hand one out.
    .select({ id: usersTable.id, firstName: usersTable.firstName, lastName: usersTable.lastName })
    .from(usersTable)
    .where(and(inArray(usersTable.id, userIds), isNull(usersTable.deletedAt)))
  return new Map(
    users.map((user) => {
      return [user.id, `${user.firstName} ${user.lastName}`]
    }),
  )
}

/**
 * Whether a word turns up in a member: in the first name, the last name, ANY of their addresses
 * or ANY name they own.
 *
 * Every address, current, earlier or pending, not only the current one: somebody arriving from
 * the GDT server holds the address that was first, which may well be one the member has since
 * changed. A deleted address does not count. Usernames the same way: the one somebody was known
 * by counts as much as the current one. `exists` rather than a join, which would name a member
 * once per matching row.
 *
 * `user_aliases` holds the names of own members only: a member of another community is found by the
 * one name stored with them.
 *
 * `%` and `_` in the word act as wildcards.
 *
 * A condition on a row of `users`: the admin's member search asks it of every member, the
 * support's list of the member of each request (supportTickets.ts) -- one search, found alike.
 */
export const memberHasWord = (word: string) => {
  const pattern = `%${word}%`
  return or(
    like(usersTable.firstName, pattern),
    like(usersTable.lastName, pattern),
    like(usersTable.alias, pattern),
    exists(
      drizzleDb()
        .select({ id: userContactsTable.id })
        .from(userContactsTable)
        .where(
          and(
            eq(userContactsTable.userId, usersTable.id),
            like(userContactsTable.email, pattern),
            isNull(userContactsTable.deletedAt),
          ),
        ),
    ),
    exists(
      drizzleDb()
        .select({ id: userAliasesTable.id })
        .from(userAliasesTable)
        .where(
          and(eq(userAliasesTable.userId, usersTable.id), like(userAliasesTable.alias, pattern)),
        ),
    ),
  )
}

/**
 * The admin's member search: a page of this community's own members in whom every word of the text
 * turns up, by id, and how many there are in all. One word may sit in the name and the next in an
 * address, so "Michael Müller" finds "Michael E." "Müller", whichever word comes first. Those of
 * other communities are listed by `dbSelectForeignUsersPage`.
 *
 * Deleted members are included unless `byDeleted` says otherwise; `byActivated` asks for the
 * confirmation of the address in force.
 */
export async function dbSelectLocalUsersPage(
  searchText: string,
  filters: { byActivated?: boolean | null; byDeleted?: boolean | null } | null,
  currentPage: number,
  pageSize: number,
  order: Order,
) {
  const byActivated = filters?.byActivated ?? null
  const byDeleted = filters?.byDeleted ?? null
  const where = and(
    eq(usersTable.foreign, false),
    byActivated === null ? undefined : eq(userContactsTable.emailChecked, byActivated),
    byDeleted === null
      ? undefined
      : byDeleted
        ? isNotNull(usersTable.deletedAt)
        : isNull(usersTable.deletedAt),
    ...searchWords(searchText).map(memberHasWord),
  )
  const [[total], users] = await Promise.all([
    drizzleDb()
      .select({ count: count() })
      .from(usersTable)
      .leftJoin(userContactsTable, eq(userContactsTable.id, usersTable.emailId))
      .where(where),
    drizzleDb()
      .select({
        id: usersTable.id,
        gradidoId: usersTable.gradidoId,
        communityUuid: usersTable.communityUuid,
        alias: usersTable.alias,
        firstName: usersTable.firstName,
        lastName: usersTable.lastName,
        createdAt: usersTable.createdAt,
        deletedAt: usersTable.deletedAt,
        creationAllowed: usersTable.creationAllowed,
        gmsAllowed: usersTable.gmsAllowed,
        location: usersTable.location,
        emailContact: {
          email: userContactsTable.email,
          emailChecked: userContactsTable.emailChecked,
          createdAt: userContactsTable.createdAt,
          updatedAt: userContactsTable.updatedAt,
        },
        role: { role: userRolesTable.role, supportDuty: userRolesTable.supportDuty },
      })
      .from(usersTable)
      .leftJoin(userContactsTable, eq(userContactsTable.id, usersTable.emailId))
      // 0..1 by shape: user_roles.user_id is UNIQUE (migration 0135).
      .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
      .where(where)
      .orderBy(order === Order.ASC ? asc(usersTable.id) : desc(usersTable.id))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize),
  ])
  return { count: total.count, users }
}

export type LocalUserOfPage = Awaited<ReturnType<typeof dbSelectLocalUsersPage>>['users'][number]

/**
 * How many members the admin's member search finds for this text under each of its tabs. The first
 * four count own members by the filters the tabs hand to `dbSelectLocalUsersPage`: a deleted one is deleted,
 * whatever became of their address. `foreign` counts what `dbSelectForeignUsersPage` lists.
 */
export async function dbCountSearchedUsers(searchText: string) {
  const own = eq(usersTable.foreign, false)
  const living = and(own, isNull(usersTable.deletedAt))
  const having = (condition: SQL | undefined) => count(sql`case when ${condition} then 1 end`)
  const [counts] = await drizzleDb()
    .select({
      all: having(own),
      activated: having(and(living, eq(userContactsTable.emailChecked, true))),
      unconfirmed: having(and(living, eq(userContactsTable.emailChecked, false))),
      deleted: having(and(own, isNotNull(usersTable.deletedAt))),
      foreign: having(eq(usersTable.foreign, true)),
    })
    .from(usersTable)
    .leftJoin(userContactsTable, eq(userContactsTable.id, usersTable.emailId))
    .where(and(...searchWords(searchText).map(memberHasWord)))
  return counts
}

/**
 * A page of the members of other communities this server has stored, in whom every word of the text
 * turns up, and how many there are in all. One is stored with their username, the older ones with
 * their name as well; `createdAt` is when this server first heard of them, `deletedAt` when an
 * administrator deleted them here. The community's name is
 * null where the community has none, or is not known here any more.
 */
export async function dbSelectForeignUsersPage(
  searchText: string,
  currentPage: number,
  pageSize: number,
  order: Order,
) {
  const where = and(eq(usersTable.foreign, true), ...searchWords(searchText).map(memberHasWord))
  const [[total], users] = await Promise.all([
    drizzleDb().select({ count: count() }).from(usersTable).where(where),
    drizzleDb()
      .select({
        userId: usersTable.id,
        gradidoID: usersTable.gradidoId,
        communityUuid: usersTable.communityUuid,
        communityName: communitiesTable.name,
        alias: usersTable.alias,
        firstName: usersTable.firstName,
        lastName: usersTable.lastName,
        createdAt: usersTable.createdAt,
        deletedAt: usersTable.deletedAt,
      })
      .from(usersTable)
      .leftJoin(communitiesTable, eq(communitiesTable.communityUuid, usersTable.communityUuid))
      .where(where)
      .orderBy(order === Order.ASC ? asc(usersTable.id) : desc(usersTable.id))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize),
  ])
  return { count: total.count, users }
}

/**
 * A page of the admins and moderators with what their role lets them see, and how many there are
 * in all. By `createdAt`, and among equal ones by id in the same direction.
 */
export async function dbFindAdminUsersPage(currentPage: number, pageSize: number, order: Order) {
  // MODERATOR_AI belongs here too: a KI-Moderator is a moderator who may additionally use
  // Crea, so leaving the role out would drop real moderators from the community info page
  // and leave their groups without a contact.
  const where = and(
    inArray(userRolesTable.role, ASSIGNABLE_ROLE_NAMES),
    isNull(usersTable.deletedAt),
  )
  const direction = order === Order.ASC ? asc : desc
  const [[total], users] = await Promise.all([
    drizzleDb()
      .select({ count: count() })
      .from(usersTable)
      .innerJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
      .where(where),
    drizzleDb()
      .select({
        id: usersTable.id,
        alias: usersTable.alias,
        role: userRolesTable.role,
        visibleCreationGroups: userRolesTable.visibleCreationGroups,
      })
      .from(usersTable)
      .innerJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
      .where(where)
      .orderBy(direction(usersTable.createdAt), direction(usersTable.id))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize),
  ])
  return { count: total.count, users }
}

/**
 * The ids of all local members whose account is not deleted, for an export that reads them in
 * batches. `onlyGmsAllowed`: those alone who allow the GMS to hold a copy of them.
 */
export async function dbFindLocalUserIds(onlyGmsAllowed = false): Promise<number[]> {
  const rows = await drizzleDb()
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.foreign, false),
        isNull(usersTable.deletedAt),
        onlyGmsAllowed ? eq(usersTable.gmsAllowed, true) : undefined,
      ),
    )
  return rows.map(({ id }) => id)
}

/**
 * The members of one other community that this community holds a `users` row for -- the rows
 * the federation stores for the counterparty of a transfer (`foreign = 1`, core and federation
 * `storeForeignUser`). What the refresh of picture dates asks that community about (AS-019,
 * backend refreshForeignMemberAvatarDates).
 *
 * Only `foreign = 1`: this community's own members carry the home community's uuid, and their
 * dates come from their own pictures, never from another community.
 *
 * Ordered by id, so the blocks the caller cuts are the same from one run to the next.
 */
export async function dbSelectForeignMemberGradidoIds(communityUuid: Uuid): Promise<Uuid[]> {
  const rows = await drizzleDb()
    .select({ gradidoId: usersTable.gradidoId })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.foreign, true),
        eq(usersTable.communityUuid, communityUuid),
        isNull(usersTable.deletedAt),
      ),
    )
    .orderBy(usersTable.id)
  return rows.map((row) => row.gradidoId)
}

/**
 * The latest balance of every member who has one - one row per member, from their most
 * recent booking. Moved from `backend/src/graphql/resolver/StatisticsResolver.ts`.
 *
 * "Most recent" is `getLastTransaction`'s rule: latest `balance_date`, and of those the
 * highest id. The TypeORM version matched `balance_date = MAX(balance_date)` instead, so a
 * member with two bookings at the same moment came back twice - counted twice as active and
 * with both balances in the sums. Production had one such member.
 */
export async function dbSelectLatestUserBalances(): Promise<
  { balance: GradidoUnit; balanceDate: Date }[]
> {
  const latest = aliasedTable(transactionsTable, 't')
  return drizzleDb()
    .select({
      balance: transactionsTable.balance,
      balanceDate: transactionsTable.balanceDate,
    })
    .from(usersTable)
    .innerJoin(transactionsTable, eq(usersTable.id, transactionsTable.userId))
    .where(
      and(
        eq(
          transactionsTable.id,
          drizzleDb()
            .select({ id: latest.id })
            .from(latest)
            .where(eq(latest.userId, usersTable.id))
            .orderBy(desc(latest.balanceDate), desc(latest.id))
            .limit(1),
        ),
        isNull(usersTable.deletedAt),
      ),
    )
    .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
}

/**
 * The addresses of the members who can sign in, for the load tests (`backend/loadtest`). With
 * `balanceOver` only those whose latest booking left them more than that, before decay.
 */
export async function dbSelectSignInEmails(balanceOver?: GradidoUnit): Promise<string[]> {
  const latest = aliasedTable(transactionsTable, 't')
  const rows = await drizzleDb()
    .select({ email: userContactsTable.email })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(userContactsTable.id, usersTable.emailId))
    .leftJoin(
      transactionsTable,
      eq(
        transactionsTable.id,
        drizzleDb()
          .select({ id: latest.id })
          .from(latest)
          .where(eq(latest.userId, usersTable.id))
          .orderBy(desc(latest.balanceDate), desc(latest.id))
          .limit(1),
      ),
    )
    .where(
      and(
        eq(usersTable.foreign, false),
        isNull(usersTable.deletedAt),
        ne(usersTable.password, 0n),
        eq(userContactsTable.emailChecked, true),
        balanceOver && gt(transactionsTable.balance, balanceOver),
      ),
    )
    .orderBy(usersTable.id)
  return rows.map((row) => row.email)
}

/**
 * Mark these members as published to the GMS, now. Moved from `batchUpdateGmsStatus` in
 * `backend/src/graphql/resolver/util/sendUserToGms.ts`; `dbClearGmsRegistration` above is
 * its counterpart.
 */
export async function dbMarkUsersGmsRegistered(userIds: number[]): Promise<void> {
  await drizzleDb()
    .update(usersTable)
    .set({ gmsRegistered: true, gmsRegisteredAt: new Date() })
    .where(inArray(usersTable.id, userIds))
}

/**
 * Store a freshly derived password together with the scheme it was derived under.
 *
 * The two always travel together, and that is the whole reason this is one function
 * rather than two calls to `dbUserUpdateField` below: the hash means nothing without the
 * salt rule that produced it, so a row that carries the new hash under the old scheme can
 * no longer be signed in to. The login writes here when it meets an account still on the
 * EMAIL scheme and has just verified the password, so it can rewrite it under
 * GRADIDO_ID -- which is why the salt must not change under a hash already written.
 *
 * `accountState` goes along where setting the password is what activates the account
 * (setPassword); left out, the column stays as it is. Pass `tx` where the write has to land
 * together with others.
 *
 * No `deleted_at` condition: the caller has the row in hand, having just read and checked
 * it. Returns the number of rows matched.
 */
export async function dbUserUpdatePassword(
  userId: number,
  passwordEncryptionType: PasswordEncryptionType,
  password: bigint,
  accountState?: AccountState,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number> {
  const rows = await tx
    .update(usersTable)
    .set({ password, passwordEncryptionType, accountState })
    .where(eq(usersTable.id, userId))
  return rows[0] ? rows[0].affectedRows : 0
}

/**
 * The `users` columns that must never be written one at a time: each only means something
 * together with the other. A hash stored without its scheme -- or a scheme changed under a
 * stored hash -- leaves an account nobody can sign in to. Written through
 * dbUserUpdatePassword, and only there.
 */
type UserCoupledColumn = 'password' | 'passwordEncryptionType'

/** Every `users` column dbUserUpdateField may write on its own. */
export type UserSingleColumn = Exclude<keyof UserInsert, UserCoupledColumn>

/**
 * One column of one `users` row, by name.
 *
 * For the single-field writes that used to be `dbUser.field = x; await dbUser.save()` --
 * which sent the WHOLE row back, every column of it, and so could carry along anything
 * another request had changed in between. Named columns only: `K extends UserSingleColumn`
 * makes a typo a compile error and gives the value the column's own type.
 *
 * ⛔ Not the password columns: `UserSingleColumn` leaves them out, so
 * `dbUserUpdateField(id, 'password', …)` does not compile. Two fields that only make sense
 * together belong in a function of their own, the way dbUserUpdatePassword is one; whoever
 * reaches for two calls of this in a row should write that function instead.
 * return affectedRows
 */
export async function dbUserUpdateField<K extends UserSingleColumn>(
  userId: number,
  field: K,
  value: UserInsert[K],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number> {
  const rows = await tx
    .update(usersTable)
    .set({
      [field]: value,
    })
    .where(eq(usersTable.id, userId))
  return rows[0] ? rows[0].affectedRows : 0
}

export async function dbUserUpdateFields(
  userId: number,
  values: Partial<UserInsert>,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number> {
  const rows = await tx.update(usersTable).set(values).where(eq(usersTable.id, userId))
  return rows[0] ? rows[0].affectedRows : 0
}

// Not a soft delete, really remove the user and his user contact from db, used in RegisterUser if something after creating user failed
export async function dbRemoveUser(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number> {
  if (userId) {
    const rows = await tx.delete(usersTable).where(eq(usersTable.id, userId))
    return rows[0] ? rows[0].affectedRows : 0
  }
  return 0
}

/**
 * A `users` row on the trace: the table itself, or an aliased copy of it.
 *
 * ⚠️ The alias is why this is a union rather than `typeof usersTable`: `alias(usersTable,
 * 'referrer')` carries the alias as its table name and is therefore not the same type.
 * Spelling it as the two whole TABLES rather than as the columns they have in common is
 * deliberate -- a structural `{ deletedAt, foreign }` would also accept a table the query
 * has not joined, and Drizzle would then emit a column nobody put in scope: an error the
 * compiler cannot see and MariaDB answers with 1054 at request time.
 */
type TraceMember = typeof usersTable | BuildAliasTable<typeof usersTable, string>

/** The address row `users.email_id` points at, likewise as the table or an alias of it. */
type TraceAddress = typeof userContactsTable | BuildAliasTable<typeof userContactsTable, string>

/**
 * Whether a member on the referral trace can still be reached: their account is there, and
 * it belongs to this community.
 *
 * ⛔ ONE rule, used by everything that reads the trace, and that is the whole point of it
 * being a function. The overview tile mirrors an arrival back and the contact list holds
 * the same people permanently; two copies of this condition would be two locks that drift,
 * and the drift shows up as the tile naming somebody the list does not know, or the other
 * way round -- with nothing on either screen to say which of them is wrong.
 *
 * `foreign = false` is not derived from the deletion mark: a member on this trace is always
 * local by the way `referrer_id` is written (a transaction link of this community, or an
 * address on this community's server), and spelling it out keeps the condition true if that
 * ever changes.
 *
 * ⛔ And nobody is their own contact. A row with `referrer_id = id` cannot come out of
 * registration, but an import or a data fix can write one, and every reader of the trace
 * has to refuse it alike: without this the overview tile would mirror a member back at
 * themselves as the person who showed them Gradido, while the contact list left them out
 * -- two screens, different people, which is exactly what this function exists to prevent.
 * The caller passes whoever is asking; on the arrival side that is the referrer, on the
 * referrer side the arriving member.
 */
const reachableOnTrace = (member: TraceMember, notThisMember: number) =>
  and(isNull(member.deletedAt), eq(member.foreign, false), ne(member.id, notThisMember))

/**
 * Whether an arrival counts: reachable as above, and somebody walked through the door of
 * the confirmation mail.
 *
 * ⛔ The address condition belongs HERE rather than at each caller. The trace is written at
 * registration, before the address is confirmed, so counting every row would let anybody
 * raise an echo at a stranger -- or plant themselves in a stranger's contact list -- by
 * registering made-up accounts under that stranger's name in the address (G §11.10,
 * KF-013). A confirmed address is a door somebody had to walk through.
 *
 * `address` is the `user_contacts` row `users.email_id` points at, which is the address in
 * force; the caller joins it.
 */
const confirmedArrival = (member: TraceMember, address: TraceAddress, notThisMember: number) =>
  and(reachableOnTrace(member, notThisMember), eq(address.emailChecked, true))

/**
 * The public name of whoever brought this member here, or null when nobody did.
 *
 * `users.referrer_id` has been written since 2022 and this was its first reader; the
 * contact list is the second and third (`dbSelectReferralContactsByUserId` below).
 *
 * A referrer whose account is gone is no answer: the wallet would offer to thank somebody
 * who cannot receive anything. That condition is `reachableOnTrace` above, shared with
 * everything else that reads this trace.
 *
 * ⚠️ The asking member's own deletion mark is a separate matter and stays here: it is
 * about who is asking, not about who is being named.
 */
export async function dbFindReferrerAlias(userId: number): Promise<string | null> {
  const referrer = aliasedTable(usersTable, 'referrer')
  const rows = await drizzleDb()
    .select({ alias: referrer.alias })
    .from(usersTable)
    .innerJoin(referrer, eq(usersTable.referrerId, referrer.id))
    .where(
      and(
        eq(usersTable.id, userId),
        isNull(usersTable.deletedAt),
        reachableOnTrace(referrer, userId),
      ),
    )
    .limit(1)
  return rows.length ? rows[0].alias : null
}

/**
 * The most recent person who arrived over this member, and whether they are the only one
 * - what the tile mirrors back.
 *
 * ⛔ Only CONFIRMED addresses count, and only accounts that are still there -- that whole
 * condition is `confirmedArrival` above, shared with the contact list so the tile and the
 * list can never name different people.
 *
 * `first` is what carries "only first times" (ZE-006): the warm sentence belongs to the
 * first arrival, every further one is reported plainly. Two rows are enough to answer it,
 * which is why the limit is 2 and there is no count - one row back means this is the only
 * one.
 *
 * ⚠️ `first` is measured on the arrivals that are still there, not on everyone who ever
 * arrived. Somebody who came over this member and has since deleted their account leaves
 * no trace here, so a later arrival is greeted as the first - which is what the member
 * sees anyway, because the deleted one disappeared from the tile when it was deleted.
 * Reading deleted rows to decide what a third party is told would give a closed account
 * an after-life it was closed to end (AGENTS.md, Pillar 2). The test below pins this.
 */
export async function dbFindLatestArrival(referrerId: number): Promise<ReferralArrival | null> {
  const rows = await drizzleDb()
    .select({
      id: usersTable.id,
      alias: usersTable.alias,
      gradidoId: usersTable.gradidoId,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        eq(usersTable.referrerId, referrerId),
        confirmedArrival(usersTable, userContactsTable, referrerId),
      ),
    )
    .orderBy(desc(usersTable.createdAt))
    .limit(2)
  if (!rows.length) {
    return null
  }
  return {
    userId: rows[0].id,
    gradidoId: rows[0].gradidoId,
    alias: rows[0].alias,
    firstName: rows[0].firstName,
    lastName: rows[0].lastName,
    createdAt: rows[0].createdAt,
    first: rows.length === 1,
  }
}

/**
 * One arrival as the tile shows it: who they are, who they are called, when they got
 * here, and whether it is the only one.
 *
 * `gradidoId` is handed on so the tile can offer a way to REACH this person rather than
 * only name them (ZE-010). It tells the caller nothing they were not being told already:
 * the contact list has been naming the same arrival to the same member since the referral
 * trace became its second source.
 *
 * ⛔ Still no count, and still only the one latest arrival (ZE-007): a way to reach one
 * person is a mirror, a list of them with a number over it is a score.
 */
export type ReferralArrival = {
  /** This community's own row id -- what the avatar's date is looked up by. */
  userId: number
  gradidoId: Uuid
  alias: string
  /**
   * ⛔ The REAL names, and they exist here for exactly one purpose: the backend hashes
   * them into the avatar's colour digit (`avatarColorIndex`, NU-017) so the circle on the
   * tile is the colour that member has everywhere else. They must never be put in an
   * answer -- the public name is `alias` above, and NU-019 is what says so. The same rule
   * the `User` model follows, which computes the digit in its constructor and delivers
   * only the digit.
   */
  firstName: string | null
  lastName: string | null
  createdAt: Date
  first: boolean
}

/**
 * One row of the referral trace, in the shape the contact list groups by.
 *
 * ⛔ Structurally `ContactRow` (queries/transactions.ts), and NOT its declared type: that
 * type lives in the file that calls this one, so importing it here would close a circle
 * between the two query modules. The caller assigns these rows to `ContactRow[]`, and that
 * assignment is where the compiler checks the two shapes still agree -- the check is there
 * rather than here on purpose, because that is the place the agreement matters.
 *
 * `bookings` is 0 and `deletedAt` is null by construction: nobody has exchanged anything
 * with this person yet, and a deleted account is not on this list at all.
 */
export type ReferralContact = {
  linkedUserId: number
  communityUuid: Uuid
  gradidoId: Uuid
  alias: string | null
  deletedAt: null
  firstAt: Date
  lastAt: Date
  bookings: number
  origin: ContactOrigin
}

/**
 * The people this member is a contact of through the referral trace: whoever showed them
 * Gradido, and whoever came here over them.
 *
 * The second source of the contact list (KF-012, decided 20.09.2026). A contact arises from
 * a shared event and is therefore mutual and never added by hand -- a booking was the only
 * such event the list knew, and the invitation is the other one. It is already written:
 * `users.referrer_id` since 2022, so this reads a trace rather than starting to keep one.
 * No table, no write, no process that could fall out of step.
 *
 * Two looks at `users`, one per direction:
 *
 *   - ONE row at most for whoever brought the asking member here, dated with the asking
 *     member's OWN `created_at` -- the day this contact began is the day they registered,
 *     not the day the other person did;
 *   - one row per person who came over them, dated with THAT person's `created_at` -- the
 *     same date the overview tile shows, so the list and the tile sort a person to the same
 *     place (A6).
 *
 * `firstAt` and `lastAt` are that one date twice: an arrival is a single moment, not a span.
 * Where the same person is also a booking counterparty, `mergeSamePerson` widens the span
 * over both and the contact carries its bookings AND its origin.
 *
 * ⛔ The conditions are `reachableOnTrace` and `confirmedArrival` above, the same two the
 * overview tile stands on. Only confirmed arrivals appear -- which does not make planting
 * yourself in a stranger's list impossible, it makes it exactly as hard as raising an echo
 * at them: a confirmed address, one per person. With a booking anybody can do the same
 * today, which is the measured reason KF-015 leaves removal for later.
 *
 * ⚠️ The two directions are therefore NOT alike while an address is unconfirmed, and that
 * is deliberate. The arriving member sees their referrer here with no address condition,
 * because they already read that name off the overview tile (`dbFindReferrerAlias`, which
 * has never asked about the address either) -- a condition here would make the list say
 * less than the tile. The referrer's side stays closed until the address is confirmed, and
 * then both sides open at once. It is a window, not a state; an account can be inside it
 * and signed in, because assisted registration (EM-013) sets a password before the address
 * is confirmed.
 *
 * ⚠️ No cap, and NOTHING measured bounds this set. The 713 counterparties measured for the
 * busiest account were counted on `transactions`; arrivals are an independent quantity, and
 * this feature exists precisely for the people who arrived without ever booking -- an
 * address on a flyer or in a newsletter collects them without limit. A cap would silently
 * drop people from a list whose promise is "everybody, once", so the answer is a
 * measurement rather than a number picked here:
 * `SELECT referrer_id, count(*) FROM users WHERE referrer_id IS NOT NULL GROUP BY
 * referrer_id ORDER BY 2 DESC LIMIT 10` on production says whether this needs a cap at all.
 *
 * ⛔ And it needs the index. `referrer_id` carried none until migration 0139; without it
 * every call here is a full scan of `users`, on a path the wallet takes on every contact
 * list, every page of it and every tap on a member's name.
 *
 * ⚠️ A row naming itself as its own referrer is refused by `reachableOnTrace`, which means
 * the overview tile refuses it too -- see there.
 *
 * `onlyMember` narrows both looks to ONE member, by their pair, for the caller that asks
 * about one person rather than a page (the contact window over a booking row). It is not an
 * optimisation bolted on: `isContactCounterparty` matches by the same pair, so asking the
 * database for that member returns exactly what the in-memory filter would have left --
 * while turning a scan of the trace into a lookup on `uuid_key`. Without it an account that has brought thousands of people
 * here pulled all of them over the wire to answer about one.
 */
export async function dbSelectReferralContactsByUserId(
  userId: number,
  onlyMember?: { gradidoId: Uuid; communityUuid: Uuid },
): Promise<ReferralContact[]> {
  const db = drizzleDb()
  const referrer = aliasedTable(usersTable, 'referrer')

  const showedMeQuery = db
    .select({
      linkedUserId: referrer.id,
      communityUuid: referrer.communityUuid,
      gradidoId: referrer.gradidoId,
      alias: referrer.alias,
      // The asking member's own registration: the day THIS contact began.
      at: usersTable.createdAt,
    })
    .from(usersTable)
    .innerJoin(referrer, eq(usersTable.referrerId, referrer.id))
    .where(
      and(
        eq(usersTable.id, userId),
        isNull(usersTable.deletedAt),
        reachableOnTrace(referrer, userId),
        onlyMember &&
          and(
            eq(referrer.gradidoId, onlyMember.gradidoId),
            eq(referrer.communityUuid, onlyMember.communityUuid),
          ),
      ),
    )
    .limit(1)

  const cameOverMeQuery = db
    .select({
      linkedUserId: usersTable.id,
      communityUuid: usersTable.communityUuid,
      gradidoId: usersTable.gradidoId,
      alias: usersTable.alias,
      at: usersTable.createdAt,
    })
    .from(usersTable)
    .innerJoin(userContactsTable, eq(usersTable.emailId, userContactsTable.id))
    .where(
      and(
        eq(usersTable.referrerId, userId),
        confirmedArrival(usersTable, userContactsTable, userId),
        onlyMember &&
          and(
            eq(usersTable.gradidoId, onlyMember.gradidoId),
            eq(usersTable.communityUuid, onlyMember.communityUuid),
          ),
      ),
    )

  // One wave, not two: the two looks share nothing but the id they are asked about.
  const [showedMe, cameOverMe] = await Promise.all([showedMeQuery, cameOverMeQuery])

  const asContact = (
    row: {
      linkedUserId: number
      communityUuid: Uuid
      gradidoId: Uuid
      alias: string | null
      at: Date
    },
    origin: ContactOrigin,
  ): ReferralContact => ({
    linkedUserId: row.linkedUserId,
    communityUuid: row.communityUuid,
    gradidoId: row.gradidoId,
    alias: row.alias,
    deletedAt: null,
    firstAt: row.at,
    lastAt: row.at,
    bookings: 0,
    origin,
  })

  return [
    ...showedMe.map((row) => asContact(row, ContactOrigin.REFERRER)),
    ...cameOverMe.map((row) => asContact(row, ContactOrigin.ARRIVAL)),
  ]
}

// The figures of the admin's start page (CommunityFiguresResolver): sums, never who. An account
// is one of this community's own: a row the federation stores for a member of another community
// (`foreign`) is nobody's account here.

/**
 * How many of this community's accounts were deleted, from each moment on -- one number per
 * moment, in the order given; `null` counts every deleted account. One statement for all of them.
 * An account that was restored since is not deleted any more and not counted.
 */
export async function dbCountUsersDeleted(froms: (Date | null)[]): Promise<number[]> {
  const [row] = await drizzleDb()
    .select(countFields(froms, rowsFrom(usersTable.deletedAt)))
    .from(usersTable)
    .where(and(eq(usersTable.foreign, false), isNotNull(usersTable.deletedAt)))
  return countsOfRow(row, froms)
}

/**
 * dbCountUsersDeleted by calendar week (figureCounts.ts): this community's accounts deleted in
 * each week from `from` on. A week without one is not in the answer.
 */
export async function dbCountUsersDeletedByWeek(from: Date): Promise<WeeklyCount[]> {
  const week = weekStartOf(usersTable.deletedAt)
  return drizzleDb()
    .select({ weekStart: week, n: count() })
    .from(usersTable)
    .where(and(eq(usersTable.foreign, false), gte(usersTable.deletedAt, from)))
    .groupBy(week)
    .orderBy(week)
}

/**
 * A home the map can draw: a point with two usable coordinates -- the rule the backend applies
 * when it reads the column (`Point2Location`, which asks `isUsableLocation` in `shared`). A pin
 * saved without a position is stored as NULL (customGeometry), and a row from before 10.09.2026
 * may still hold a latitude of 91, which the backend reads as no position. The point is
 * (longitude latitude), as GeoJSON orders it.
 */
const hasUsableHome = and(
  isNotNull(usersTable.location),
  sql`st_x(${usersTable.location}) between -180 and 180`,
  sql`st_y(${usersTable.location}) between -90 and 90`,
)

/** How many of this community's accounts have set a home, not deleted: a stock, as of now. */
export async function dbCountUsersWithHome(): Promise<number> {
  const [row] = await drizzleDb()
    .select({ accounts: count() })
    .from(usersTable)
    .where(and(eq(usersTable.foreign, false), isNull(usersTable.deletedAt), hasUsableHome))
  return row?.accounts ?? 0
}

/**
 * How many of this community's accounts can be found on the map, as of now: they allow it and
 * have set a home, and are not deleted -- the rule of `isFindableOnMap` (backend), without the
 * two switches of the server. Where those are off, nobody is shown, and this still says how many
 * members put themselves on the map.
 */
export async function dbCountUsersFindable(): Promise<number> {
  const [row] = await drizzleDb()
    .select({ accounts: count() })
    .from(usersTable)
    .where(
      and(
        eq(usersTable.foreign, false),
        isNull(usersTable.deletedAt),
        eq(usersTable.gmsAllowed, true),
        hasUsableHome,
      ),
    )
  return row?.accounts ?? 0
}

export async function dbInsertUsers(
  users: UserInsert[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  if (users.length === 0) {
    return
  }
  await tx.insert(usersTable).values(users)
}
