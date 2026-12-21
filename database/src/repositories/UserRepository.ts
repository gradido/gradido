import { and, count, eq, sql } from 'drizzle-orm'
import { GradidoUnit, Uuid } from 'shared'
import { NativeUserQueries } from 'shared-native'
import * as v from 'valibot'
import { DrizzleTransaction, prepared } from '../AppDatabase'
import { DbFullUser, fullUserSchema } from '../data'
import { dbSelectLastBalanceAndOpenLinkHolds } from '../queries'
import { dbFindAuthUserByGradidoId, dbFindFullUserByGradidoId } from '../queries/user'
import { usersTable } from '../schemas/drizzle.schema'

/** What the check of a request needs of its member (backend authGuard), in one statement. */
export type AuthUser = {
  id: number
  role: string | null
  supportDuty: boolean
  /** false for a project account: it creates nothing (RESTRICTED_FOR_PROJECT_ACCOUNT) */
  creationAllowed: boolean
  /** with `createdAt`: whether the grace period of an unconfirmed address is over (RESTRICTED_WHILE_UNCONFIRMED) */
  emailChecked: boolean
  createdAt: Date
}

/**
 * What the services read about a member, at `AppDatabase.getInstance().users`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeUserRepository instead, which answers
 * the same in C++ (shared-native).
 */
export class UserRepository {
  /**
   * The member's balance at `time`, as the wallet shows it: their last booking up to `time` decayed
   * to `time`, less what the links open at `time` hold back, to the cent, and how many links that
   * are. 0 without a booking by then. A booking or link change after `time` does not count, so the
   * answer for a given `time` stays the same. Booking and links come from one statement, so they
   * see the same committed state; `tx` only puts it into the caller's transaction.
   */
  async balanceAt(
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
    // never null on a booking: the type is that of the links' holds in the same statement
    if (!lastTransactionBalance) {
      throw new Error(`transaction ${lastTransaction.id} has no balance`)
    }
    let balance = lastTransactionBalance.calculateDecay(lastTransaction.date, time).balance
    for (const link of rows) {
      if (Number(link.kind) === 0) {
        continue
      }
      if (!link.amount || !link.value) {
        throw new Error(`NULL amount and/or holdAvailableAmount on transaction_links: ${link.id}`)
      }
      // link.value = holdAvailableAmount
      balance = balance.subtract(link.value.decayed(link.date, time))
    }
    return { balance: balance.toDecimalPlaces(2), linkCount: rows.length - 1 }
  }

  /**
   * The member of this community with the gradido id, their role row (role null without one) and
   * whether they may create: what an auth check needs. Null where no member of this community has the id.
   */
  async authUserByGradidoId(gradidoId: Uuid): Promise<AuthUser | null> {
    return dbFindAuthUserByGradidoId(gradidoId)
  }

  /**
   * The signed-in member's full profile: the row with the address in force and the role row
   * (null without one). Null where no home member who is not deleted has the gradido id.
   */
  findFullUserByGradidoId(gradidoId: Uuid): Promise<DbFullUser | null> {
    return dbFindFullUserByGradidoId(gradidoId)
  }

  /**
   * How many accounts this community has: its own, with `withDeleted` the deleted ones too. A row
   * the federation stores for a member of another community is nobody's account here.
   */
  async countUsers(withDeleted = false): Promise<number> {
    const [row] = await prepared((tx) => {
      const withDeleted = sql.placeholder('withDeleted')
      return tx
        .select({ accounts: count() })
        .from(usersTable)
        .where(
          and(
            eq(usersTable.foreign, false),
            // decided in SQL: the query is prepared once for both values
            sql`(${withDeleted} or ${usersTable.deletedAt} is null)`,
          ),
        )
    }).execute({ withDeleted })
    return row?.accounts ?? 0
  }
}

/** UserRepository with its reads in C++, on libuv's thread pool. */
export class NativeUserRepository extends UserRepository {
  constructor(private readonly native: NativeUserQueries) {
    super()
  }

  override async balanceAt(
    userId: number,
    time: Date,
    tx?: DrizzleTransaction,
  ): Promise<{ balance: GradidoUnit; linkCount: number }> {
    // a transaction of drizzle's runs on a connection the native side cannot join
    if (tx) {
      return super.balanceAt(userId, time, tx)
    }
    const { balance, linkCount } = await this.native.balanceAt(userId, time.getTime())
    return { balance: new GradidoUnit(balance), linkCount }
  }

  override authUserByGradidoId(gradidoId: Uuid): Promise<AuthUser | null> {
    return this.native.authUserByGradidoId(gradidoId.bytes)
  }

  override async findFullUserByGradidoId(gradidoId: Uuid): Promise<DbFullUser | null> {
    // the native side builds the row as drizzle does; UserRepository.test.ts holds the two together
    const user = await this.native.fullUserByGradidoId(gradidoId.bytes)
    return user ? v.parse(fullUserSchema, user) : null
  }

  override countUsers(withDeleted = false): Promise<number> {
    return this.native.countUsers(withDeleted)
  }
}
