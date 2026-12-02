// AI-GENERATED — not an architecture reference
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit } from 'shared'
import type { NativeUserQueries } from 'shared-native'
import { DrizzleTransaction } from '../AppDatabase'
import { MemberRole, UserRepository } from './UserRepository'

/** UserRepository with its reads in C++, on libuv's thread pool. */
export class NativeUserRepository extends UserRepository {
  constructor(private readonly native: NativeUserQueries) {
    super()
  }

  override async currentBalance(
    userId: number,
    time: Date,
    tx?: DrizzleTransaction | MySql2Database,
  ): Promise<GradidoUnit> {
    // a transaction of drizzle's runs on a connection the native side cannot join
    if (tx) {
      return super.currentBalance(userId, time, tx)
    }
    return new GradidoUnit(await this.native.currentBalance(userId, time.getTime()))
  }

  override roleByGradidoId(gradidoId: string): Promise<MemberRole | null> {
    return this.native.roleByGradidoId(gradidoId)
  }
}
