// functions copied over from there previous positions, step in refactoring
// legacy code, not a architecture reference

import { Order, searchWords, Uuid, VoidResult } from 'shared'
import { EntityManager, In, IsNull, Like, Not } from 'typeorm'
import { User as DbUser } from '../entity'
import { ASSIGNABLE_ROLE_NAMES } from '../enum'
import { DBNotFoundError } from '../errorTypes'
import { dbFindUserIdsWithEveryWord } from './user'

/*
 * The TypeORM queries that select `from users`: the ones not yet translated to Drizzle, and
 * the ones that stay on TypeORM for now because they join a TypeORM transaction (see
 * `dbSetCreationAllowed`). Once one is translated it moves to `./user`, which holds only
 * Drizzle queries.
 *
 * The ones from `./user` come first. Those after them were collected from the backend -
 * step one of the query migration AGENTS.md describes, and step one only: moved, still
 * TypeORM, same options, same result.
 */

/**
 * The `users` rows for a set of ids, in one query -- how a list resolves its local
 * counterparties. `withDeleted`: a booking keeps naming a member whose account is gone
 * (AS-009 leaves them the name and takes the picture), so the lists pass true.
 *
 * TypeORM as it was in the resolvers (AGENTS.md, step 1: move); translated with the rest
 * of this file.
 */
export async function dbFindUsersByIds(
  userIds: number[],
  options: { withDeleted?: boolean } = {},
): Promise<DbUser[]> {
  if (userIds.length === 0) {
    return []
  }
  return DbUser.find({ where: { id: In(userIds) }, withDeleted: options.withDeleted ?? false })
}

export async function findUserByUuids(
  communityUuid: Uuid,
  gradidoID: Uuid,
  foreign: boolean = false,
): Promise<DbUser | null> {
  return DbUser.findOne({
    where: { foreign, communityUuid, gradidoID },
    relations: ['emailContact'],
  })
}

/**
 * ES-021: switch an account between "person, may create" and "project account, may not".
 * This one column and nothing else — the callers hold a request-context snapshot of the
 * member, and a full `save()` would write every stale column back (see dbUserUpdateField in `./user`).
 *
 * TypeORM rather than Drizzle, on purpose: the declaration writes this column AND an event
 * row, and the two must land together or not at all. The events live in TypeORM, one
 * transaction covers one ORM only (AGENTS.md), so this write joins the event's side through
 * the `manager` of that transaction. Without a transaction: `dbUserUpdateField`.
 *
 * Writing the value the row already holds is a success: mysql2 connects with FOUND_ROWS,
 * so `affected` counts the matched row, not a changed one — dbClearGmsRegistration
 * (`./user`) relies on the same thing.
 */
export async function dbSetCreationAllowed(
  userId: number,
  allowed: boolean,
  manager: EntityManager,
): Promise<VoidResult<DBNotFoundError>> {
  const result = await manager.update(DbUser, { id: userId }, { creationAllowed: allowed })
  if (result.affected === 1) {
    return { success: true }
  }
  return { success: false, error: new DBNotFoundError('users', `id = ${userId}`) }
}

/** Persist a member - inside the caller's transaction when given. */
export async function dbSaveUser(user: DbUser, manager?: EntityManager): Promise<DbUser> {
  return manager ? manager.save(user) : DbUser.save(user)
}

/** Moved from `backend/src/apis/gms/ExportUsers.ts`. */
export async function dbFindUsersWithEmailContactByIds(ids: number[]): Promise<DbUser[]> {
  return DbUser.find({
    where: { id: In(ids) },
    relations: ['emailContact'],
  })
}

/**
 * One page of the members who have an e-mail address, with that address, and the count
 * of all of them. Moved from `backend/src/apis/humhub/ExportUsers.ts`.
 *
 * Ordered by id: pages are only pages over a fixed order. TypeORM happened to page by id
 * anyway - with joins it fetches the page's ids first and appends the primary key to that
 * query's order - but it said nothing about the rows within a page, and it stops doing even
 * that the day the relation goes.
 */
export async function dbFindUsersWithEmailContactPage(
  page: number,
  limit: number,
): Promise<[DbUser[], number]> {
  return DbUser.findAndCount({
    relations: { emailContact: true },
    order: { id: Order.ASC },
    skip: page * limit,
    take: limit,
    where: { emailContact: { email: Not(IsNull()) } },
  })
}

/**
 * One page of the admins and moderators, with their roles, and the count of all of them.
 * Moved from `searchAdminUsers` in `backend/src/graphql/resolver/UserResolver.ts`.
 *
 * By `createdAt`, and among equal ones by id in the same direction - see
 * `dbFindUsersWithEmailContactPage` for what TypeORM did without it.
 */
export async function dbFindAdminUsersPage(
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[DbUser[], number]> {
  // MODERATOR_AI belongs here too: a KI-Moderator is a moderator who may additionally use
  // Crea, so leaving the role out would drop real moderators from the community info page
  // and leave their groups without a contact.
  return DbUser.findAndCount({
    relations: ['userRole'],
    where: {
      userRole: { role: In(ASSIGNABLE_ROLE_NAMES) },
    },
    order: {
      createdAt: order,
      id: order,
    },
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  })
}

type SearchUsersFilters = {
  byActivated?: boolean | null
  byDeleted?: boolean | null
}

function emailCheckedQuery(filters: SearchUsersFilters) {
  return filters.byActivated ?? undefined
}

function deletedAtQuery(filters: SearchUsersFilters | null) {
  return filters?.byDeleted !== undefined && filters?.byDeleted !== null
    ? filters.byDeleted
      ? Not(IsNull())
      : IsNull()
    : undefined
}

/**
 * The admin's member search, own members only -- those of other communities are listed by
 * `dbSelectForeignUsersPage`: every word of the text has to turn up in a member, see
 * `dbFindUserIdsWithEveryWord`.
 * Moved from `backend/src/graphql/resolver/util/findUsers.ts`.
 */
export const dbFindUsers = async (
  select: string[],
  searchCriteria: string,
  filters: SearchUsersFilters | null,
  currentPage: number,
  pageSize: number,
  order = Order.ASC,
): Promise<[DbUser[], number]> => {
  const words = searchWords(searchCriteria)
  const idsWithEveryWord = words.length > 0 ? await dbFindUserIdsWithEveryWord(words) : null
  if (idsWithEveryWord?.length === 0) {
    return [[], 0]
  }
  const status = {
    foreign: false,
    deletedAt: deletedAtQuery(filters),
    // The "activated" filter still reads the current address.
    emailContact: filters
      ? {
          emailChecked: emailCheckedQuery(filters),
        }
      : undefined,
  }
  const where = idsWithEveryWord
    ? [{ id: In(idsWithEveryWord), ...status }]
    : // No word asked for: everybody who has a name.
      [
        { firstName: Like('%'), ...status },
        { lastName: Like('%'), ...status },
      ]
  const selectFind = Object.fromEntries(select.map((item) => [item, true]))
  const relations = ['emailContact', 'userRole']
  const orderFind = {
    id: order,
  }
  const take = pageSize
  const skip = (currentPage - 1) * pageSize
  const withDeleted = true

  const [users, count] = await DbUser.findAndCount({
    where,
    withDeleted,
    select: selectFind,
    relations,
    order: orderFind,
    take,
    skip,
  })
  return [users, count]
}
