// AI-GENERATED — not an architecture reference
import { EntityManager } from 'typeorm'
import { Contribution as DbContribution } from '../entity'

/**
 * The contribution as it stands, its row held under a write lock for the rest of the caller's
 * transaction: what is decided on it still holds when the change is written. `null` where there is
 * none, or it is deleted.
 *
 * The FIRST statement of its transaction: a plain read before it would fix the transaction's view
 * (REPEATABLE READ), and what the wait for the lock let through would stay unseen.
 */
export async function dbLockContribution(
  id: number,
  manager: EntityManager,
): Promise<DbContribution | null> {
  return manager.findOne(DbContribution, { where: { id }, lock: { mode: 'pessimistic_write' } })
}

/**
 * `dbLockContribution` with the member and their address; `user` is null where the member is deleted.
 * In a second statement: joined to the first, the lock would hold the rows of the member as well.
 */
export async function dbLockContributionWithUser(
  id: number,
  manager: EntityManager,
): Promise<DbContribution | null> {
  if (!(await dbLockContribution(id, manager))) {
    return null
  }
  return manager.findOne(DbContribution, {
    where: { id },
    relations: { user: { emailContact: true } },
  })
}
