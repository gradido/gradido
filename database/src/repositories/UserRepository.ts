// AI-GENERATED — not an architecture reference
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit } from 'shared'
import { DrizzleTransaction } from '../AppDatabase'
import { dbFindLastTransactionBalance } from '../queries/transactions'
import { dbFindUserRoleByGradidoId } from '../queries/user'
import { transactionLinksDecayed } from './transactionLinksDecayed'

export type MemberRole = { id: number; role: string | null; supportDuty: boolean }

/**
 * What the services read about a member, at `AppDatabase.getInstance().users`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeUserRepository instead, which answers
 * the same in C++ (shared-native).
 */
export class UserRepository {
  /**
   * The member's balance as the wallet shows it: the last booking decayed up to `time`, less what
   * their open links hold back, to the cent. 0 without a booking. Pass `tx` to read both on the
   * same state of the data (one connection: the queries run one after the other).
   */
  async currentBalance(
    userId: number,
    time: Date,
    tx?: DrizzleTransaction | MySql2Database,
  ): Promise<GradidoUnit> {
    const last = await dbFindLastTransactionBalance(userId, tx)
    if (!last) {
      return new GradidoUnit(0n)
    }
    // TODO: remove after make balance column not null in db
    if (!last.balance) {
      throw new Error(`transaction ${last.id} has no balance`)
    }
    const { sumHoldAvailableDecayedAmount } = await transactionLinksDecayed(userId, time, tx)
    return last.balance
      .calculateDecay(last.balanceDate, time)
      .balance.subtract(sumHoldAvailableDecayedAmount)
      .toDecimalPlaces(2)
  }

  /**
   * The member of this community with the gradido id and their role row (role null without one):
   * what an auth check needs. Null where no member of this community has the id.
   */
  async roleByGradidoId(gradidoId: string): Promise<MemberRole | null> {
    const user = await dbFindUserRoleByGradidoId(gradidoId)
    return user && { ...user, supportDuty: user.supportDuty ?? false }
  }
}
