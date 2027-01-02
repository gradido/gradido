// AI-GENERATED — not an architecture reference
import { and, asc, count, desc, eq, getColumns, inArray, isNull } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { Order } from 'shared'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { DbContributionMessage } from '../data'
import {
  ContributionMessageInsert,
  contributionMessagesTable,
  contributionsTable,
  usersTable,
} from '../schemas/drizzle.schema'

/**
 * The message of thanks a member's first creation ended with (ES-009): the one DIALOG
 * message the signer put on the bundle, read back off the thread it was written to. The
 * first by id, because the thanks is the first thing the signer says; a review note that
 * follows a failed confirm sits behind it. Null for a member whose bundle carries no note --
 * a process that was handed to a human without a signer to write one.
 */
export async function dbSelectFirstCreationMessage(userId: number): Promise<string | null> {
  const rows = await drizzleDb()
    .select({ message: contributionMessagesTable.message })
    .from(contributionMessagesTable)
    .innerJoin(
      contributionsTable,
      eq(contributionsTable.id, contributionMessagesTable.contributionId),
    )
    .where(
      and(
        eq(contributionsTable.userId, userId),
        eq(contributionsTable.firstCreation, true),
        eq(contributionMessagesTable.type, 'DIALOG'),
        eq(contributionMessagesTable.isModerator, true),
        isNull(contributionMessagesTable.deletedAt),
      ),
    )
    .orderBy(contributionMessagesTable.id)
    .limit(1)
  return rows[0]?.message ?? null
}

/** One statement for all the rows it is given. Returns their ids, in the order of the rows. */
export async function dbInsertContributionMessages(
  rows: ContributionMessageInsert[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number[]> {
  if (rows.length === 0) {
    return []
  }
  const inserted = await tx.insert(contributionMessagesTable).values(rows).$returningId()
  return inserted.map(({ id }) => id)
}

/**
 * A page of one contribution's messages of these types, and how many there are in all. Without
 * deleted ones; `user` is null where the author's account is deleted.
 */
export async function dbSelectContributionMessagesPage(
  contributionId: number,
  types: string[],
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[DbContributionMessage[], number]> {
  const where = and(
    eq(contributionMessagesTable.contributionId, contributionId),
    inArray(contributionMessagesTable.type, types),
    isNull(contributionMessagesTable.deletedAt),
  )
  const direction = order === Order.ASC ? asc : desc
  return drizzleDb().transaction(
    async (tx) => {
      const messages = await tx
        .select({ ...getColumns(contributionMessagesTable), user: usersTable })
        .from(contributionMessagesTable)
        .leftJoin(
          usersTable,
          and(eq(usersTable.id, contributionMessagesTable.userId), isNull(usersTable.deletedAt)),
        )
        .where(where)
        .orderBy(
          direction(contributionMessagesTable.createdAt),
          direction(contributionMessagesTable.id),
        )
        .limit(pageSize)
        .offset((currentPage - 1) * pageSize)
      const [total] = await tx
        .select({ count: count() })
        .from(contributionMessagesTable)
        .where(where)
      return [messages, total.count]
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
