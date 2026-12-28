// AI-GENERATED — not an architecture reference
import { and, eq, gte, lt } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { Result, Uuid } from 'shared'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { DBNotFoundError } from '../errorTypes'
import { liteSessionsTable, usersTable } from '../schemas/drizzle.schema'

/** A device's long-lived sign-in ("Angemeldet bleiben", migration 0181), as the auth checker reads it. */
export interface LiteSession {
  id: number
  userId: number
  gradidoId: Uuid
  lastUsedAt: Date
}

/**
 * Starts the long-lived sign-in of a device. The member's sign-ins not used since `usedSince` are
 * deleted on the way: they sign nobody in any more, and nothing else clears them.
 */
export async function dbStartLiteSession(
  userId: number,
  tokenHash: Buffer,
  usedSince: Date,
  db: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await db
    .delete(liteSessionsTable)
    .where(and(eq(liteSessionsTable.userId, userId), lt(liteSessionsTable.lastUsedAt, usedSince)))
  await db.insert(liteSessionsTable).values({ userId, tokenHash })
}

/**
 * The sign-in a token stands for, with the gradido id of its member, if it was used since
 * `usedSince`. One lookup on the unique key of the hash and one on the primary key of `users`: it
 * runs with every request of a device that signs in this way.
 * TODO: flip timeout, store last valid date instead of last touch
 */
export async function dbFindLiteSession(
  tokenHash: Buffer,
  usedSince: Date,
): Promise<Result<LiteSession, DBNotFoundError>> {
  const rows = await drizzleDb()
    .select({
      id: liteSessionsTable.id,
      userId: liteSessionsTable.userId,
      gradidoId: usersTable.gradidoId,
      lastUsedAt: liteSessionsTable.lastUsedAt,
    })
    .from(liteSessionsTable)
    .innerJoin(usersTable, eq(usersTable.id, liteSessionsTable.userId))
    .where(
      and(eq(liteSessionsTable.tokenHash, tokenHash), gte(liteSessionsTable.lastUsedAt, usedSince)),
    )
    .limit(1)
  const row = rows.at(0)
  return row
    ? { success: true, value: row }
    : { success: false, error: new DBNotFoundError('lite_sessions', 'the token asked about') }
}

/** Marks the sign-in as used at `now`: the member did something with it. */
export async function dbTouchLiteSession(id: number, now: Date): Promise<void> {
  await drizzleDb()
    .update(liteSessionsTable)
    .set({ lastUsedAt: now })
    .where(eq(liteSessionsTable.id, id))
}

/** Ends the sign-in of one device: the one of this token, and only where it is the member's. */
export async function dbEndLiteSession(userId: number, tokenHash: Buffer): Promise<void> {
  await drizzleDb()
    .delete(liteSessionsTable)
    .where(and(eq(liteSessionsTable.userId, userId), eq(liteSessionsTable.tokenHash, tokenHash)))
}

/**
 * Ends the sign-ins of every device of the member: their password changed. Pass `tx` of the
 * password's own write: the two land together, or neither does.
 */
export async function dbEndLiteSessionsOf(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await tx.delete(liteSessionsTable).where(eq(liteSessionsTable.userId, userId))
}
