// AI-GENERATED — not an architecture reference
import { EntityManager } from 'typeorm'
import { Contribution as DbContribution } from '../entity'

/**
 * dbLockContribution in a TypeORM transaction, with the member and their address; `user` is null
 * where the member is deleted. In a second statement: joined to the first, the lock would hold the
 * rows of the member as well.
 */
export async function dbLockContributionWithUser(
  id: number,
  manager: EntityManager,
): Promise<DbContribution | null> {
  const locked = await manager.findOne(DbContribution, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  })
  if (!locked) {
    return null
  }
  return manager.findOne(DbContribution, {
    where: { id },
    relations: { user: { emailContact: true } },
  })
}
