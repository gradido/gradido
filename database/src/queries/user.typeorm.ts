// functions copied over from there previous positions, step in refactoring
// legacy code, not a architecture reference

import { VoidResult } from 'shared'
import { EntityManager } from 'typeorm'
import { User as DbUser } from '../entity'
import { DBNotFoundError } from '../errorTypes'

/*
 * The TypeORM queries that select `from users` and stay on TypeORM for now: `dbSetCreationAllowed`
 * joins a TypeORM transaction, `dbSaveUser` stores the entity the profile update changes. Once one
 * is translated it moves to `./user`, which holds only Drizzle queries.
 */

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
