import { GradidoUnit } from 'shared'
import { NativeUserQueries } from 'shared-native'
import { DrizzleTransaction } from '../AppDatabase'
import { dbSelectLastBalanceAndOpenLinkHolds } from '../queries'
import { dbFindUserRoleByGradidoId } from '../queries/user'

export type MemberRole = { id: number; role: string | null; supportDuty: boolean }

/**
 * What the services read about a member, at `AppDatabase.getInstance().users`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeUserRepository instead, which answers
 * the same in C++ (shared-native).
 */
export class UserRepository {
  /**
   * The member's balance as the wallet shows it: the last booking decayed up to `time`, less what
   * their open links hold back, to the cent. 0 without a booking. Booking and links come from one
   * statement, so they see the same committed state; `tx` only puts it into the caller's transaction.
   */
  async currentBalance(
    userId: number,
    time: Date,
    tx?: DrizzleTransaction,
  ): Promise<{ balance: GradidoUnit; linkCount: number }> {
    const rows = await dbSelectLastBalanceAndOpenLinkHolds(userId, time, tx)
    const lastTransaction = rows.find((row) => Number(row.kind) === 0)
    if (!lastTransaction) {
      return { balance: new GradidoUnit(0n), linkCount: 0 }
    }
    const lastTransactionBalance = lastTransaction.value
    // TODO: remove after make balance column not null in db
    if (!lastTransactionBalance) {
      throw new Error(`transaction ${lastTransaction.id} has no balance`)
    }
    // a booking written after `time` was taken (by a request at the same moment) is the newest
    // state: counted undecayed, not decayed backwards
    const end = lastTransaction.date > time ? lastTransaction.date : time
    let balance = lastTransactionBalance.calculateDecay(lastTransaction.date, end).balance
    for (const link of rows) {
      if (Number(link.kind) === 0) {
        continue
      }
      if (!link.amount || !link.value) {
        throw new Error(`NULL amount and/or holdAvailableAmount on transaction_links: ${link.id}`)
      }
      // link.value = holdAvailableAmount
      balance = balance.subtract(link.value.decayed(link.date, end))
    }
    return { balance: balance.toDecimalPlaces(2), linkCount: rows.length - 1 }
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

/** UserRepository with its reads in C++, on libuv's thread pool. */
export class NativeUserRepository extends UserRepository {
  constructor(private readonly native: NativeUserQueries) {
    super()
  }

  override async currentBalance(
    userId: number,
    time: Date,
    tx?: DrizzleTransaction,
  ): Promise<{ balance: GradidoUnit; linkCount: number }> {
    // a transaction of drizzle's runs on a connection the native side cannot join
    if (tx) {
      return super.currentBalance(userId, time, tx)
    }
    const { balance, linkCount } = await this.native.currentBalance(userId, time.getTime())
    return { balance: new GradidoUnit(balance), linkCount }
  }

  override roleByGradidoId(gradidoId: string): Promise<MemberRole | null> {
    return this.native.roleByGradidoId(gradidoId)
  }
}
