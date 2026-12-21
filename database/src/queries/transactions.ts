import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  notExists,
  or,
  SQL,
  sql,
} from 'drizzle-orm'
import { alias as aliasedTable, unionAll } from 'drizzle-orm/mysql-core'
import { MySql2Database } from 'drizzle-orm/mysql2'
import {
  ContactOrigin,
  GradidoUnit,
  isAliasEraName,
  Order,
  Result,
  TransactionTypeId,
  Uuid,
  VoidResult,
} from 'shared'
import { In } from 'typeorm'
import { DrizzleTransaction, drizzleDb, prepared } from '../AppDatabase'
import { Transaction as DbTransaction } from '../entity'
import { DBInsertFailed, DBNotFoundError } from '../errorTypes'
import {
  chatConversationMembersTable,
  chatConversationsTable,
  chatMessagesTable,
  TransactionInsert,
  TransactionSelect,
  transactionLinksTable,
  transactionReactionsTable,
  transactionsTable,
  usersTable,
} from '../schemas'
import { ChatMemberRef } from './chatConversationMembers'
import { dbSelectDirectChatContactsByMember } from './chatConversations'
import {
  countFields,
  countsOfRow,
  derivedAtOrAfter,
  derivedRowsFrom,
  rowsFrom,
  WeeklyCount,
  weekStartOf,
} from './figureCounts'
import { dbSelectReferralContactsByUserId, ReferralContact } from './user'

const transactionInsertFailed = (row: TransactionInsert) =>
  new DBInsertFailed<TransactionInsert>('transactions', row)

export const getLastTransaction = async (
  userId: number,
  relations?: string[],
): Promise<DbTransaction | null> => {
  return DbTransaction.findOne({
    where: { userId },
    order: { balanceDate: Order.DESC, id: Order.DESC },
    relations,
  })
}

export async function dbInsertTransaction(
  transaction: TransactionInsert,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<Result<number, DBInsertFailed<TransactionInsert>>> {
  const rows = await tx.insert(transactionsTable).values(transaction)
  const firstRow = rows[0]
  if (firstRow && firstRow.affectedRows === 1) {
    return { success: true, value: firstRow.insertId }
  }
  return { success: false, error: transactionInsertFailed(transaction) }
}

export async function dbGetLastTransaction(
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<TransactionSelect | null> {
  const rows = await tx
    .select()
    .from(transactionsTable)
    .orderBy(desc(transactionsTable.balanceDate))
    .limit(1)
  return rows[0] ?? null
}

export async function dbGetLastTransactionForUser(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<TransactionSelect | null> {
  const rows = await tx
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.balanceDate))
    .limit(1)
  return rows[0] ?? null
}

export async function dbGetLastTransactionIdForUser(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number | null> {
  const rows = await tx
    .select({ id: transactionsTable.id })
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.balanceDate))
    .limit(1)
  return rows[0]?.id ?? null
}

export async function dbGetLastTransactionId(
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number | null> {
  const rows = await tx
    .select({ id: transactionsTable.id })
    .from(transactionsTable)
    .orderBy(desc(transactionsTable.balanceDate))
    .limit(1)
  return rows[0]?.id ?? null
}

export async function dbFindLastTransactionBalance(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
) {
  const rows = await tx
    .select({
      id: transactionsTable.id,
      balance: transactionsTable.balance,
      balanceDate: transactionsTable.balanceDate,
    })
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
    .limit(1)
  return rows[0] ?? null
}

/**
 * The member's last booking at or before `time` and the holds of their links open at `time`, in ONE
 * statement: both read the same committed state without a transaction. Open at `time`: created by
 * then, not yet expired, and neither redeemed nor deleted by then. The booking is the row with
 * `kind` 0 (none without a booking), `value` its balance; a link row has `kind` 1, `value` its
 * hold. In no particular order.
 */
export function dbSelectLastBalanceAndOpenLinkHolds(
  userId: number,
  time: Date,
  tx?: DrizzleTransaction,
) {
  const nullable = (
    column: typeof transactionsTable.balance | typeof transactionsTable.amount,
  ): SQL<GradidoUnit | null> => sql`${column}`.mapWith(column)
  return prepared((tx) => {
    // the member's last booking up to `time` (kind 0) and the links of theirs open at `time` (kind 1)
    const userId = sql.placeholder('userId')
    const time = sql.placeholder('time')
    return unionAll(
      tx
        .select({
          kind: sql<number>`0`.as('kind'),
          id: transactionsTable.id,
          // Nullable like the link's columns below: a union has one type for both.
          value: nullable(transactionsTable.balance),
          amount: nullable(transactionsTable.amount),
          date: transactionsTable.balanceDate,
        })
        .from(transactionsTable)
        .where(and(eq(transactionsTable.userId, userId), lte(transactionsTable.balanceDate, time)))
        .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
        .limit(1),
      tx
        .select({
          kind: sql<number>`1`.as('kind'),
          id: transactionLinksTable.id,
          value: transactionLinksTable.holdAvailableAmount,
          amount: transactionLinksTable.amount,
          date: transactionLinksTable.createdAt,
        })
        .from(transactionLinksTable)
        .where(
          and(
            eq(transactionLinksTable.userId, userId),
            or(
              isNull(transactionLinksTable.redeemedAt),
              gt(transactionLinksTable.redeemedAt, time),
            ),
            or(isNull(transactionLinksTable.deletedAt), gt(transactionLinksTable.deletedAt, time)),
            gt(transactionLinksTable.validUntil, time),
            lte(transactionLinksTable.createdAt, time),
          ),
        ),
    )
  }, tx).execute({ userId, time })
}

export async function dbRemoveTransaction(
  id: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
) {
  const rows = await tx.delete(transactionsTable).where(eq(transactionsTable.id, id))
  return rows[0].affectedRows
}

/**
 * The two booking kinds that have a counterparty. A creation is booked with nobody -- and
 * yet carries the confirming moderator's id in `linked_user_id` (ContributionResolver), which
 * is why every list that names a counterparty restricts the type with this constant.
 */
export const COUNTERPARTY_TYPES = [TransactionTypeId.SEND, TransactionTypeId.RECEIVE]

/**
 * Who a booking list is narrowed to: ONE other member, by their pair. Every booking with a
 * counterparty carries the pair, whether it also points at a `users` row or not (migrations
 * 0066 and 0080 filled it on the old rows; checked on production: no row with
 * `linked_user_id` lacks it), so the pair alone finds all of them.
 *
 * ⚠️ One rule, spelled twice for now: the contact list is Drizzle, the paged list below is
 * still TypeORM (AGENTS.md step 1, moved and not yet translated). They share the type
 * constant and ContactResolver.test holds them against each other; step 2 -- translating
 * `dbSelectTransactionsByUserId` -- is where the two spellings become one predicate.
 */
export interface BookingCounterparty {
  gradidoId: Uuid
  communityUuid: Uuid
}

/**
 * Whether one grouped contact IS the counterparty asked about -- by the pair, the same rule
 * `dbSelectTransactionsByUserId` selects bookings by, in the grouped domain.
 *
 * ⛔ The two rules must stay one rule. The contact window states a number ("51 bookings") and the
 * link under that number opens the booking list narrowed by `dbSelectTransactionsByUserId`. A
 * contact matched here by a rule the booking filter does not share would put a count over a list of
 * a different length, and nothing on either screen would say which was wrong.
 *
 * ⚠️ A contact off the referral trace alone matches here too, and answers with a count of 0
 * over an empty booking list -- which is the two rules agreeing, not drifting. What must not
 * happen is a LINK to that empty list, and the window does not draw one where the count is 0
 * (ContactWindow.vue).
 */
const isContactCounterparty = (row: ContactRow, counterparty: BookingCounterparty): boolean =>
  row.gradidoId.equals(counterparty.gradidoId) &&
  counterparty.communityUuid.equals(row.communityUuid)

/**
 * The four bundles can describe the SAME person more than once -- joined back into one
 * contact, which carries whatever each of them knew.
 *
 * A member of another community whose `users` row the federation stored at some point has bookings
 * of BOTH shapes: the older ones carry no `linked_user_id` and are grouped by the pair, the newer
 * ones carry it (settlePendingReceiveTransaction writes it) and are grouped by the row.
 * `dbSelectTransactionsByUserId` finds both shapes by the pair, so their booking list has always
 * been one list -- but the grouping handed back two contacts, each holding a part of the figures.
 *
 * ⛔ Merged for the WHOLE list, not only where it is narrowed. "Everyone this member has exchanged
 * Gradido with, each once" is what this function promises, and the contact window states these
 * figures directly over a link into the list `dbSelectTransactionsByUserId` selects: a merge on one
 * screen and not the other would have the two disagree about one person, which is worse than either
 * answer alone. The duplication predates the narrowing; the narrowing is what made it state a wrong
 * NUMBER instead of an extra row. (coderabbit, PR #3842.)
 *
 * ⚠️ Rows without a community uuid are left alone -- there is nothing to match them against,
 * a pair is the only key both shapes carry. None should exist: a local row takes the uuid
 * from `users` (NOT NULL since migration 0134), and a booking with another community always
 * records theirs, because a community without a uuid is unverified and cannot take part in
 * one. The `null` check is what the column's type demands, not a case that occurs.
 *
 * ⚠️ The referral bundle joins the same way and for the same reason: somebody who came
 * here over this member and has since sent them Gradido is ONE contact, with the count
 * from the booking and the origin from the trace. Its rows always carry the pair (a `users`
 * row has both columns), so they are never the ones left alone below.
 *
 * ★ And the merge is safe even where the assumption behind it does not hold. The pair is
 * what `users.uuid_key` makes unique (migration 0073), so two rows carrying it ARE one
 * person, whichever grouping found them -- the merge does not depend on remote rows only
 * ever naming another community. Were a home member somehow to turn up on both sides, the
 * two would be joined, which is the right answer for them too.
 *
 * ⚠️ The chat bundle joins for the same reason: somebody this member has booked with AND
 * written to is ONE contact, with the count from the bookings and the unread number and the
 * time of the last message from the conversation. It brings one row per person (one direct
 * conversation per pair, `dbSelectDirectChatContactsByMember`), and the two chat fields are
 * joined by sum and by maximum all the same, like the bookings and the dates: those give
 * the same answer in any order and for any number of rows, so no row has to win.
 */
const mergeSamePerson = (rows: ContactRow[]): ContactRow[] => {
  const byPair = new Map<string, ContactRow>()
  const contacts: ContactRow[] = []
  for (const row of rows) {
    const key = row.communityUuid === null ? null : row.communityUuid.key + row.gradidoId.key
    const seen = key === null ? undefined : byPair.get(key)
    if (seen === undefined) {
      if (key !== null) {
        byPair.set(key, row)
      }
      contacts.push(row)
      continue
    }
    // The half with the `users` row wins the identity, so the caller reads the member's
    // CURRENT alias, picture and deletion mark rather than the name one booking recorded.
    if (seen.linkedUserId === null && row.linkedUserId !== null) {
      seen.linkedUserId = row.linkedUserId
      seen.alias = row.alias
      seen.deletedAt = row.deletedAt
    }
    // The origin survives the join: a booking row carries none, so a person who is both a
    // counterparty and on the referral trace keeps the trace's word whichever of the two
    // rows was seen first.
    //
    // ⚠️ Where two rows both carry one, the FIRST one wins, and that is the order of the
    // bundles below rather than a rule. It cannot arise from registration -- `referrer_id`
    // is written once, for a new account -- but a data fix that makes two members each
    // other's referrer would put the same person at both ends of the trace, and then which
    // origin the wallet shows is decided by an array position. Whoever adds a source that
    // carries an origin has to decide it properly (the chat bundle carries none); today the
    // case needs a write that no code path makes.
    seen.origin = seen.origin ?? row.origin
    // Exactly what `dbSelectTransactionsByUserId` counts for this person.
    if (row.firstAt < seen.firstAt) {
      seen.firstAt = row.firstAt
    }
    if (row.lastAt > seen.lastAt) {
      seen.lastAt = row.lastAt
    }
    seen.bookings += row.bookings
    seen.unreadChatMessages += row.unreadChatMessages
    // The latest message and the latest booking go with their own time: the message of the
    // later conversation, the booking of the later grouping (one person's bookings can be split
    // between the two groupings).
    if (
      row.lastChatMessageAt !== null &&
      (seen.lastChatMessageAt === null || row.lastChatMessageAt > seen.lastChatMessageAt)
    ) {
      seen.lastChatMessageAt = row.lastChatMessageAt
      seen.lastChatMessageId = row.lastChatMessageId
    }
    if (
      row.lastBookingAt !== null &&
      (seen.lastBookingAt === null || row.lastBookingAt > seen.lastBookingAt)
    ) {
      seen.lastBookingAt = row.lastBookingAt
      seen.lastBookingId = row.lastBookingId
    }
  }
  return contacts
}

/**
 * One member's bookings, one page at a time, with the row before each one (which feeds
 * `previousBalance`) -- the whole account, or only the bookings shared with `counterparty`.
 *
 * Moved here from `backend/src/graphql/resolver/util/getTransactionList.ts` -- step one of
 * the query migration AGENTS.md describes, and step one only: still TypeORM, same options,
 * same result. Renamed for the `db…` rule because this delivery touched it (the way
 * `dbGetUserById` was); `getLastTransaction` above is untouched and keeps its name.
 */
export const dbSelectTransactionsByUserIdLegacy = async (
  userId: number,
  limit: number,
  offset: number,
  order: Order,
  counterparty?: BookingCounterparty,
): Promise<[DbTransaction[], number]> => {
  return DbTransaction.findAndCount({
    where: counterparty
      ? {
          userId,
          typeId: In(COUNTERPARTY_TYPES),
          linkedUserGradidoID: counterparty.gradidoId,
          linkedUserCommunityUuid: counterparty.communityUuid,
        }
      : { userId },
    order: { balanceDate: order, id: order },
    relations: ['previousTransaction'],
    skip: offset,
    take: limit,
  })
}

export function dbSelectTransactionsByUserId(
  userId: number,
  limit: number,
  offset: number,
  order: Order,
  counterparty?: BookingCounterparty,
): Promise<TransactionSelect[]> {
  const drizzleOrder = order === Order.ASC ? asc : desc
  return drizzleDb()
    .select()
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, userId),
        counterparty
          ? and(
              inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
              eq(transactionsTable.linkedUserGradidoId, counterparty.gradidoId),
              eq(transactionsTable.linkedUserCommunityUuid, counterparty.communityUuid),
            )
          : undefined,
      ),
    )
    .orderBy(drizzleOrder(transactionsTable.balanceDate), drizzleOrder(transactionsTable.id))
    .offset(offset)
    .limit(limit)
}

export async function dbCountTransactionsByUserId(
  userId: number,
  counterparty?: BookingCounterparty,
): Promise<number> {
  const [row] = await drizzleDb()
    .select({ count: count() })
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, userId),
        counterparty
          ? and(
              inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
              eq(transactionsTable.linkedUserGradidoId, counterparty.gradidoId),
              eq(transactionsTable.linkedUserCommunityUuid, counterparty.communityUuid),
            )
          : undefined,
      ),
    )
  return row.count
}

const TransactionNotFound = (where: string) => new DBNotFoundError('transactions', where)

/** What a reaction to a transfer has to know of the booking it hangs on. */
export interface ReceivedTransfer {
  id: number
  /**
   * Whether whoever sent the transfer is a member of THIS server: their `users` row is one of
   * this community's own. False for a member of another community the federation stored a row
   * for, and for a sender the booking names by their pair alone.
   */
  senderIsMemberHere: boolean
  /**
   * The `users` id of whoever sent the transfer (`linked_user_id`), or null where the booking
   * names them by their pair alone. With `senderIsMemberHere` it is this server's own member:
   * the one the mail about a first reaction goes to (W1).
   */
  senderUserId: number | null
  /**
   * The amount and the memo of the transfer, as the mail about a reaction tells the sender
   * which thank-you is meant.
   */
  amount: GradidoUnit
  memo: string
}

/**
 * The member's own RECEIVE booking of a transfer, by its id -- the row a reaction to a transfer
 * hangs on (migration 0159): only the recipient reacts, and this is how a caller is known to be
 * one.
 *
 * ⛔ Whether the sender is a member here is read off this server's own `users` row
 * (`foreign`), never off the community uuids on the booking: on a booking from afar those are
 * what another server's request named (Transaction.logic's senderIdOf has the same reasoning).
 * A booking from afar may carry a `linked_user_id` all the same: `users` holds rows for members
 * of other communities too. The join reads that row's own word either way.
 *
 * DBNotFoundError for everything else, with nothing that tells these apart: no such id,
 * somebody else's booking, the member's own SEND row, a creation.
 */
export async function dbSelectReceivedTransferOfUser(
  transactionId: number,
  userId: number,
): Promise<Result<ReceivedTransfer, DBNotFoundError>> {
  const rows = await drizzleDb()
    .select({
      id: transactionsTable.id,
      senderForeign: usersTable.foreign,
      senderUserId: transactionsTable.linkedUserId,
      amount: transactionsTable.amount,
      memo: transactionsTable.memo,
    })
    .from(transactionsTable)
    .leftJoin(usersTable, eq(usersTable.id, transactionsTable.linkedUserId))
    .where(
      and(
        eq(transactionsTable.id, transactionId),
        eq(transactionsTable.userId, userId),
        eq(transactionsTable.typeId, TransactionTypeId.RECEIVE),
      ),
    )
    .limit(1)
  const row = rows[0]
  return row
    ? {
        success: true,
        value: {
          id: row.id,
          senderIsMemberHere: row.senderForeign === false,
          senderUserId: row.senderUserId,
          amount: row.amount,
          memo: row.memo,
        },
      }
    : {
        success: false,
        error: TransactionNotFound(`id = ${transactionId} as a transfer received by the member`),
      }
}

/** A booking as the line under a contact's name shows it (E-083). */
export interface BookingLine {
  id: number
  /** SEND where the member gave, RECEIVE where they were given. */
  typeId: TransactionTypeId
  /** The Gradido it moved, as the member's own row carries them: negative on a SEND. */
  amount: GradidoUnit
  memo: string
  balanceDate: Date
}

/**
 * The member's own SEND and RECEIVE rows with these ids, in one query for a whole list: the
 * latest booking with each contact (dbSelectContactsByUserId, `lastBookingId`). Another member's
 * row, or a row of another type, has no entry; nor has an id without a row. In no particular
 * order -- the caller matches them by id.
 *
 * `balanceDate` comes from the column, which Drizzle reads as UTC, as it reads chat_messages: so
 * the booking's time and the time of the latest message can be compared, whatever the process's
 * time zone (see the note on the two kinds of date in dbSelectContactsByUserId).
 */
export async function dbSelectBookingLinesOfUser(
  userId: number,
  ids: number[],
): Promise<BookingLine[]> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) {
    return []
  }
  const rows = await drizzleDb()
    .select({
      id: transactionsTable.id,
      typeId: transactionsTable.typeId,
      amount: transactionsTable.amount,
      memo: transactionsTable.memo,
      balanceDate: transactionsTable.balanceDate,
    })
    .from(transactionsTable)
    .where(
      and(
        inArray(transactionsTable.id, unique),
        eq(transactionsTable.userId, userId),
        inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
      ),
    )
  // The where clause leaves only SEND and RECEIVE rows: the column's type is a plain number.
  return rows.map((row) => ({
    id: row.id,
    typeId: row.typeId as TransactionTypeId,
    amount: row.amount,
    memo: row.memo,
    balanceDate: row.balanceDate,
  }))
}

export async function dbUpdateBalanceAndDate(txPart: {
  id: number
  balance: GradidoUnit
  balanceDate: Date
}): Promise<VoidResult<DBNotFoundError>> {
  const result = await drizzleDb()
    .update(transactionsTable)
    .set({
      balance: txPart.balance,
      balanceDate: txPart.balanceDate,
    })
    .where(eq(transactionsTable.id, txPart.id))

  const firstRow = result[0]
  if (firstRow && firstRow.affectedRows === 1) {
    return { success: true }
  }
  return {
    success: false,
    error: TransactionNotFound(`id = ${txPart.id}`),
  }
}

/**
 * One person in a member's contact list -- from the bookings, the referral trace or a
 * conversation, joined by `mergeSamePerson` where they are the same person.
 *
 * Two kinds of booking row come out of the same query, told apart by `linkedUserId`:
 *
 *   - a member of THIS community: `linkedUserId` is set, and `communityUuid`, `gradidoId`,
 *     `alias` and `deletedAt` come from their `users` row (joined, so a renamed member
 *     shows their current alias and an old booking without the uuid pair still resolves);
 *   - a member of ANOTHER community: `linkedUserId` is null, the pair comes from the
 *     booking itself and `alias` is the name the NEWEST booking with them carried --
 *     which is all this community ever learns about them, unless the federation stored a
 *     `users` row with `foreign = 1`, which the caller looks up by the pair.
 *
 * ⚠️ `alias` for a foreign contact is null unless the stored `linked_user_name` has the
 * shape of an alias (`isAliasEraName`): before the alias era that column held an assembled
 * real name, and NU-019 forbids that name to reach a member by any path -- shown OR
 * searched. The guard sits here, before `search` runs over the rows, so that the search can
 * never confirm a name the row would not show. The resolver applies the same rule once
 * more when it builds the model (isAliasEraName); that is a second lock, not the first.
 */
export interface ContactRow {
  linkedUserId: number | null
  communityUuid: Uuid | null
  gradidoId: Uuid
  alias: string | null
  deletedAt: Date | null
  firstAt: Date
  lastAt: Date
  bookings: number
  /**
   * What made the two of them contacts where it was not a booking -- null for a row that
   * came out of the bookings, which is what the list was built on and needs no name for.
   *
   * A contact can carry both: somebody who came here over this member and has since sent
   * them Gradido is one contact with a count AND an origin, joined by `mergeSamePerson`.
   */
  origin: ContactOrigin | null
  /**
   * The messages in the conversation with them that this member has not read yet: above
   * their own read pointer, written by the other side. 0 where there is no conversation.
   */
  unreadChatMessages: number
  /** When the latest message of that conversation arrived here; null where there is none. */
  lastChatMessageAt: Date | null
  /**
   * That latest message itself (chat_messages.id), whose beginning the contact list shows under
   * the name (E-083); null where there is no conversation.
   */
  lastChatMessageId: number | null
  /**
   * The member's own row of the latest booking with them (transactions.id, SEND or RECEIVE) and
   * its booking time -- what the line under the name shows where a booking came after the last
   * message (E-083). Null for a contact without bookings.
   */
  lastBookingId: number | null
  lastBookingAt: Date | null
}

export interface ContactsPage {
  contacts: ContactRow[]
  /**
   * The number of PEOPLE in the list, not of bookings -- everyone the member has exchanged
   * Gradido with, everyone the referral trace puts beside them and everyone they have a
   * conversation with, each counted once.
   *
   * ⛔ One number for the whole list. There is deliberately no count of the people who
   * came over this member: a line on one person is a mirror, a sum over them is a score
   * (KF-014, ZE-007).
   */
  count: number
}

const asDate = (value: unknown): Date => (value instanceof Date ? value : new Date(String(value)))

/** The order of two contacts by their uuid pair, one without a community first; does not depend on the storage engine. */
const compareContacts = (
  a: { communityUuid: Uuid | null; gradidoId: Uuid },
  b: { communityUuid: Uuid | null; gradidoId: Uuid },
): number =>
  (a.communityUuid && b.communityUuid
    ? a.communityUuid.compare(b.communityUuid)
    : Number(!!a.communityUuid) - Number(!!b.communityUuid)) || a.gradidoId.compare(b.gradidoId)

/**
 * The stored name of a foreign counterparty, or null when it cannot be an alias -- the one
 * rule that keeps a pre-alias-era "First Last" out of the list AND out of the search.
 *
 * `isAliasEraName` comes from `shared` because the backend applies the very same rule when
 * it fills `User.alias` (see counterparty.ts). Two copies of it would be two locks that can
 * drift apart, and the drift would silently reopen the search oracle this guard closes.
 */
const aliasOrNull = (stored: unknown): string | null => {
  if (stored === null || stored === undefined) {
    return null
  }
  const name = String(stored)
  return isAliasEraName(name) ? name : null
}

/**
 * Everyone this member shares an event with -- each person once, newest contact first, with
 * the dates of the first and the latest of those events and how many bookings there were.
 * Three kinds of event: a booking, the referral trace, a message (E-023).
 *
 * A VIEW, not a table of its own, and that is what lets it have THREE sources without a
 * second truth to keep in step (KF-012). The counterparty of a booking already sits on
 * every SEND and RECEIVE row (four columns, written by executeTransaction); who brought
 * whom here already sits in `users.referrer_id`; who wrote to whom sits in the members of a
 * direct conversation. None needed a migration for this and none needs a process that
 * writes a contact somewhere when something happens.
 *
 * ⚠️ `member` is the asking member's own pair, the same person as `userId`. It is what the
 * chat bundle is asked with -- conversation members are pairs, never `users.id` -- and it
 * is required rather than optional for the reason the referral bundle is fetched here: a
 * caller who could leave it out would get a list without the people they only wrote to,
 * shorter than the window over it and with nothing on either screen to say so.
 *
 * ★ Two groupings, one list. A member of this community is grouped by `linked_user_id` (joined to
 * `users` for the CURRENT alias, picture and deletion mark), a member of another community by the
 * pair. The two are joined in memory, which is also where search and paging happen: the whole
 * grouped set is a few hundred small rows for the busiest account (713 counterparties measured),
 * and doing it here keeps the two branches out of a UNION with GROUP BY on each side.
 *
 * `search` matches the alias, case-insensitively, anywhere in it -- the guarded alias, so a
 * foreign contact whose stored name is not alias-shaped matches nothing (see ContactRow).
 *
 * `counterparty` narrows the whole thing to ONE person, by the rule `isContactCounterparty`
 * holds -- the lookup behind the contact window when it is opened from a booking row rather
 * than from the contact list. `count` is then 0 or 1.
 *
 * `order` is over `lastAt`, newest first unless asked otherwise -- the direction the API
 * offers through the house `Paginated` arguments.
 */
export async function dbSelectContactsByUserId(
  userId: number,
  options: {
    member: ChatMemberRef
    search?: string
    counterparty?: BookingCounterparty
    limit: number
    offset: number
    order?: Order
  },
): Promise<ContactsPage> {
  const db = drizzleDb()
  // Read up here because the referral bundle below is asked for narrowed where this is set.
  const { counterparty } = options
  const withCounterparty = and(
    eq(transactionsTable.userId, userId),
    inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
  )
  // The id of the NEWEST booking of the group, by the order the booking list shows them in
  // (booking time, then id), first element -- the way the remote grouping takes the name off the
  // newest booking. Not max(id): a row's booking time can be written after the row
  // (dbUpdateBalanceAndDate), and the line under the name is to be the booking the list shows on
  // top. Ids hold no comma, so the first element is whole.
  const newestBookingId =
    sql`substring_index(group_concat(${transactionsTable.id} order by ${transactionsTable.balanceDate} desc, ${transactionsTable.id} desc separator ','), ',', 1)`.mapWith(
      Number,
    )

  const localQuery = db
    .select({
      linkedUserId: transactionsTable.linkedUserId,
      communityUuid: usersTable.communityUuid,
      gradidoId: usersTable.gradidoId,
      alias: usersTable.alias,
      deletedAt: usersTable.deletedAt,
      firstAt: sql`min(${transactionsTable.balanceDate})`.mapWith(asDate),
      lastAt: sql`max(${transactionsTable.balanceDate})`.mapWith(asDate),
      bookings: sql`count(*)`.mapWith(Number),
      lastBookingId: newestBookingId,
    })
    .from(transactionsTable)
    .innerJoin(usersTable, eq(usersTable.id, transactionsTable.linkedUserId))
    .where(and(withCounterparty, isNotNull(transactionsTable.linkedUserId)))
    .groupBy(
      transactionsTable.linkedUserId,
      usersTable.communityUuid,
      usersTable.gradidoId,
      usersTable.alias,
      usersTable.deletedAt,
    )

  // The name off the NEWEST booking of the group: group_concat ordered by date, first
  // element. A newline as the separator, because neither an alias nor an assembled name
  // can contain one, and MySQL's \n escape is a literal here, not a bound parameter.
  const remoteQuery = db
    .select({
      communityUuid: transactionsTable.linkedUserCommunityUuid,
      gradidoId: transactionsTable.linkedUserGradidoId,
      alias: sql`substring_index(group_concat(${transactionsTable.linkedUserName} order by ${transactionsTable.balanceDate} desc separator '\n'), '\n', 1)`,
      firstAt: sql`min(${transactionsTable.balanceDate})`.mapWith(asDate),
      lastAt: sql`max(${transactionsTable.balanceDate})`.mapWith(asDate),
      bookings: sql`count(*)`.mapWith(Number),
      lastBookingId: newestBookingId,
    })
    .from(transactionsTable)
    .where(
      and(
        withCounterparty,
        isNull(transactionsTable.linkedUserId),
        isNotNull(transactionsTable.linkedUserGradidoId),
      ),
    )
    .groupBy(transactionsTable.linkedUserCommunityUuid, transactionsTable.linkedUserGradidoId)

  /**
   * The third bundle: the people this member is a contact of through the referral trace,
   * with no bookings behind them yet (KF-012). Fetched HERE rather than handed in by the
   * caller, and that is deliberate -- "everybody, each once" is this function's promise,
   * and the contact window reads its figures through the very same function. A caller who
   * forgot to pass the bundle would hold a list of a different length than the window over
   * it, with nothing on either screen to say which was right.
   *
   * Narrowed where the caller asked about one member, which is what the window does on
   * every tap on a name: by the pair, the rule `isContactCounterparty` holds, so the
   * database returns exactly what the filter below would have left.
   */
  const referralsPromise: Promise<ReferralContact[]> = dbSelectReferralContactsByUserId(
    userId,
    counterparty,
  )

  // ⛔ One wave, not four. The four bundles share nothing -- they are only concatenated
  // below -- and this function sits on the path the wallet takes for every contact list,
  // every page of one, and every tap on a member's name. Four sequential round trips
  // where one does is the kind of cost that only shows up as "the wallet feels slow".
  const [local, remote, referrals, chats] = await Promise.all([
    localQuery,
    remoteQuery,
    referralsPromise,
    dbSelectDirectChatContactsByMember(options.member),
  ])

  // What a row out of the bookings or the trace knows about a conversation: nothing, which
  // is no unread message and no last one. The chat bundle says otherwise where there is one.
  const noChat = { unreadChatMessages: 0, lastChatMessageAt: null, lastChatMessageId: null }
  // And what a row out of the trace or the chat knows about bookings: none, so no latest one.
  const noBooking = { lastBookingId: null, lastBookingAt: null }

  const rows: ContactRow[] = [
    ...local.map((row) => ({
      linkedUserId: row.linkedUserId,
      communityUuid: row.communityUuid,
      gradidoId: row.gradidoId,
      alias: row.alias,
      deletedAt: row.deletedAt,
      firstAt: row.firstAt,
      lastAt: row.lastAt,
      bookings: row.bookings,
      origin: null,
      ...noChat,
      lastBookingId: row.lastBookingId,
      lastBookingAt: row.lastAt,
    })),
    ...remote.map((row) => ({
      linkedUserId: null,
      communityUuid: row.communityUuid,
      // Guarded by the where clause; the type of the column is what makes this nullable.
      gradidoId: row.gradidoId as Uuid,
      alias: aliasOrNull(row.alias),
      deletedAt: null,
      firstAt: row.firstAt,
      lastAt: row.lastAt,
      bookings: row.bookings,
      origin: null,
      ...noChat,
      lastBookingId: row.lastBookingId,
      lastBookingAt: row.lastAt,
    })),
    // ⛔ BEHIND the two booking bundles, and that buys LESS than it looks like. Against a
    // `local` row it does decide identity: the local row is seen first and keeps it. Against
    // a `remote` row it decides nothing -- remote rows carry no `linked_user_id` and referral
    // rows do, so the transfer branch in `mergeSamePerson` fires on the referral row
    // whatever the order is. That branch was unreachable before this bundle existed (local
    // always preceded remote), so a person known only from legacy bookings and also on the
    // trace now takes their name from their `users` row instead of from the newest booking.
    // That is the rule the branch states, and the better answer -- `users.alias` is what the
    // resolver builds the model from anyway -- but it is a change, and the ordering is not
    // what makes it safe.
    //
    // ⚠️ The dates in this bundle and in the chat bundle below come from the COLUMN, which
    // Drizzle reads as UTC, while the booking bundles above go through `asDate`, which reads
    // the same string as local time. Measured: `TZ=Europe/Berlin` puts them an hour apart,
    // `TZ=UTC` makes them equal -- and `TZ=UTC` is pinned in the start script and in every
    // package test script, which is the only reason the two can be compared here at all. A
    // process that loses that pin sorts these bundles wrongly against the booking bundles.
    ...referrals.map((row) => ({ ...row, ...noChat, ...noBooking })),
    // The people this member has a conversation with: no bookings of their own (a booking
    // with them is its own row, joined by `mergeSamePerson`), the dates of the first and the
    // latest message, and what is unread. `lastAt` of this row IS the last message, which is
    // how a fresh message puts somebody at the top of a list sorted by `lastAt` (E-023).
    //
    // Behind the other three for the same reason and with the same limit as the referral
    // bundle: a chat row carries the `users` id wherever this server has a row for the
    // person, so against a `remote` row the transfer branch in `mergeSamePerson` hands the
    // contact that row's current alias, whatever the order.
    ...chats.map((row) => ({
      linkedUserId: row.linkedUserId,
      communityUuid: row.communityUuid,
      gradidoId: row.gradidoId,
      alias: row.alias,
      deletedAt: row.deletedAt,
      firstAt: row.firstAt,
      lastAt: row.lastAt,
      bookings: 0,
      origin: null,
      unreadChatMessages: row.unreadChatMessages,
      lastChatMessageAt: row.lastAt,
      lastChatMessageId: row.lastMessageId,
      ...noBooking,
    })),
  ]

  // Each person once, whichever of the two groupings found them -- before anything counts,
  // narrows, searches or pages, all of which would otherwise work on a split person.
  const contacts = mergeSamePerson(rows)

  // One member rather than the page: what the wallet asks when a booking row is tapped and
  // the window over it has to state the same figures the contact list states. Narrowed
  // before the search, which then has one row to look at -- the two are independent.
  const narrowed = counterparty
    ? contacts.filter((row) => isContactCounterparty(row, counterparty))
    : contacts

  const needle = options.search?.trim().toLowerCase()
  const matching = needle
    ? narrowed.filter((row) => (row.alias ?? '').toLowerCase().includes(needle))
    : narrowed
  // ⛔ The pair breaks a tie on the date. Two contacts can share a balance_date, the two
  // groupings come back in whatever order the engine chose, and every page is a SEPARATE
  // request -- so without this a tied contact can appear on two pages, or on none.
  //
  // Plain string comparison, not localeCompare, whose order depends on the platform's
  // locale data: two requests served by two processes would then page under two rules.
  // The direction applies to the tie-break as well, so the reversed list is the exact
  // reverse of the default one.
  const direction = options.order === Order.ASC ? 1 : -1
  matching.sort((a, b) => {
    const byDate = a.lastAt.getTime() - b.lastAt.getTime()
    if (byDate !== 0) {
      return direction * byDate
    }
    return direction * compareContacts(a, b)
  })

  return {
    contacts: matching.slice(options.offset, options.offset + options.limit),
    count: matching.length,
  }
}

/**
 * How many bookings of one type there were, and how many Gradido they moved, from each moment on
 * by their booking time (`balance_date`) -- both in one statement, one number per moment (the
 * figures of the admin's start page, figureCounts.ts). `creation_date` is not asked: for a
 * creation it is the month created for, not the moment it was booked.
 *
 * The Gradido in whole ones, rounded: the column holds ten thousandths. Added without their sign,
 * because a SEND row carries the amount as the sender's loss. A transfer within this community is
 * two rows, SEND and RECEIVE; ask for one side to count it once.
 */
export async function dbCountAndSumTransactionsOfType(
  typeId: TransactionTypeId,
  froms: (Date | null)[],
): Promise<{ counts: number[]; gdd: number[] }> {
  const amount = sql`abs(${transactionsTable.amount})`
  const gddFrom = (from: Date | null): SQL<number> =>
    sql<number>`round(sum(${
      from === null
        ? amount
        : sql`case when ${gte(transactionsTable.balanceDate, from)} then ${amount} end`
    }) / 10000)`.mapWith(Number)
  const [row] = await drizzleDb()
    .select({
      counts: countFields(froms, rowsFrom(transactionsTable.balanceDate)),
      gdd: countFields(froms, gddFrom),
    })
    .from(transactionsTable)
    .where(eq(transactionsTable.typeId, typeId))
  return { counts: countsOfRow(row?.counts, froms), gdd: countsOfRow(row?.gdd, froms) }
}

/**
 * dbCountAndSumTransactionsOfType by calendar week (figureCounts.ts): the bookings of one type in
 * each week from `from` on by their booking time, and the Gradido they moved, whole and rounded,
 * without their sign -- one statement. A week without a booking is not in the answer.
 */
export async function dbCountAndSumTransactionsOfTypeByWeek(
  typeId: TransactionTypeId,
  from: Date,
): Promise<(WeeklyCount & { gdd: number })[]> {
  const week = weekStartOf(transactionsTable.balanceDate)
  return drizzleDb()
    .select({
      weekStart: week,
      n: count(),
      gdd: sql<number>`round(sum(abs(${transactionsTable.amount})) / 10000)`.mapWith(Number),
    })
    .from(transactionsTable)
    .where(and(eq(transactionsTable.typeId, typeId), gte(transactionsTable.balanceDate, from)))
    .groupBy(week)
    .orderBy(week)
}

export async function dbTransactionCountFromUser(userId: number): Promise<number> {
  const rows = await prepared((tx) => {
    const userId = sql.placeholder('userId')
    return tx
      .select({ count: count() })
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, userId))
  }).execute({ userId })
  return rows[0]?.count ?? 0
}

/** A member's latest booking, by booking time and then id, or null if they have none. */
export async function dbSelectLastTransaction(
  userId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<TransactionSelect | null> {
  const rows = await tx
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
    .limit(1)
  return rows[0] ?? null
}

// One statement for all the rows it is given. Returns their ids, in the order of the rows.
export async function dbInsertTransactions(
  transactions: TransactionInsert[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number[]> {
  if (transactions.length === 0) {
    return []
  }
  const inserted = await tx.insert(transactionsTable).values(transactions).$returningId()
  return inserted.map(({ id }) => id)
}

/** Names the other row of a transfer on this one. */
export async function dbUpdateLinkedTransactionId(
  id: number,
  linkedTransactionId: number,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await tx
    .update(transactionsTable)
    .set({ linkedTransactionId })
    .where(eq(transactionsTable.id, id))
}

/** The bookings of one type that carry a picture: a motif of the greeting, or a photo. */
const withPictureOfType = (typeId: TransactionTypeId) =>
  and(eq(transactionsTable.typeId, typeId), isNotNull(transactionsTable.transactionPictureId))

/**
 * How many bookings of one type carry a picture (`transaction_picture_id`, migration 0154: one of
 * the motifs of the thank-you greeting, or a photo of the sender's own), from each moment on by
 * their booking time -- one statement, one number per moment. A transfer within this community
 * carries its picture on both rows; ask for one side to count it once.
 */
export async function dbCountTransactionsWithPicture(
  typeId: TransactionTypeId,
  froms: (Date | null)[],
): Promise<number[]> {
  const [row] = await drizzleDb()
    .select(countFields(froms, rowsFrom(transactionsTable.balanceDate)))
    .from(transactionsTable)
    .where(withPictureOfType(typeId))
  return countsOfRow(row, froms)
}

/** dbCountTransactionsWithPicture by calendar week: in each week from `from` on. */
export async function dbCountTransactionsWithPictureByWeek(
  typeId: TransactionTypeId,
  from: Date,
): Promise<WeeklyCount[]> {
  const week = weekStartOf(transactionsTable.balanceDate)
  return drizzleDb()
    .select({ weekStart: week, n: count() })
    .from(transactionsTable)
    .where(and(withPictureOfType(typeId), gte(transactionsTable.balanceDate, from)))
    .groupBy(week)
    .orderBy(week)
}

/**
 * Every account with a SEND row, with the moment of its first one: a derived table, a row an
 * account. Built for each statement that reads it.
 */
const firstSendOfEachAccount = () =>
  drizzleDb()
    .select({ firstSentAt: sql<Date>`min(${transactionsTable.balanceDate})`.as('first_sent_at') })
    .from(transactionsTable)
    .where(eq(transactionsTable.typeId, TransactionTypeId.SEND))
    .groupBy(transactionsTable.userId)
    .as('first_sends')

/**
 * How many accounts sent for the first time, from each moment on: the accounts whose FIRST SEND
 * row (`min(balance_date)`) lies at or after it -- one statement over the SEND rows, grouped by
 * account; `null` counts every account that ever sent. Every SEND row counts, as for the transfers
 * sent (dbCountAndSumTransactionsOfType): across the border, and through a link, which books its
 * SEND row when it is redeemed -- so a link's maker sends for the first time then. A deleted
 * account still counts: its first transfer happened.
 */
export async function dbCountFirstSenders(froms: (Date | null)[]): Promise<number[]> {
  const firstSends = firstSendOfEachAccount()
  const [row] = await drizzleDb()
    .select(
      countFields(froms, derivedRowsFrom(firstSends.firstSentAt, transactionsTable.balanceDate)),
    )
    .from(firstSends)
  return countsOfRow(row, froms)
}

/**
 * dbCountFirstSenders by calendar week: each account once, in the week of its first SEND row, in
 * each week from `from` on.
 */
export async function dbCountFirstSendersByWeek(from: Date): Promise<WeeklyCount[]> {
  const firstSends = firstSendOfEachAccount()
  const week = weekStartOf(firstSends.firstSentAt)
  return drizzleDb()
    .select({ weekStart: week, n: count() })
    .from(firstSends)
    .where(derivedAtOrAfter(firstSends.firstSentAt, transactionsTable.balanceDate, from))
    .groupBy(week)
    .orderBy(week)
}

/** Transfers from one person the member has not seen yet (Chat E-086). */
export interface UnreadReceivedTransfers {
  /** Whoever sent them, by the pair the member's bookings name them by (`linked_user_*`). */
  sender: ChatMemberRef
  /** How many of their transfers the member has not seen. */
  count: number
  /** The newest of them, by its id: the member's RECEIVE booking. */
  latestId: number
}

/** The member's own RECEIVE bookings they have not seen yet. */
const unseenReceivedBy = (userId: number) =>
  and(
    eq(transactionsTable.userId, userId),
    eq(transactionsTable.typeId, TransactionTypeId.RECEIVE),
    eq(transactionsTable.seen, false),
  )

/**
 * The transfers the member received and has not seen, per person who sent them (Chat E-086). The
 * chat's beat asks this every fifteen seconds while a wallet is open; it reads the member's
 * bookings through the index `user_id`.
 *
 * Bookings without the pair of whoever sent them have no person to stand at and are left out.
 * One entry per sender, however their pair is spelled: both columns are `utf8mb4_unicode_ci`, so
 * the GROUP BY compares without regard to case. Which spelling comes back is up to the database.
 */
export async function dbSelectUnreadReceivedTransfers(
  userId: number,
): Promise<UnreadReceivedTransfers[]> {
  const rows = await drizzleDb()
    .select({
      communityUuid: transactionsTable.linkedUserCommunityUuid,
      gradidoId: transactionsTable.linkedUserGradidoId,
      count: sql`count(*)`.mapWith(Number),
      latestId: sql`max(${transactionsTable.id})`.mapWith(Number),
    })
    .from(transactionsTable)
    .where(
      and(
        unseenReceivedBy(userId),
        isNotNull(transactionsTable.linkedUserCommunityUuid),
        isNotNull(transactionsTable.linkedUserGradidoId),
      ),
    )
    .groupBy(transactionsTable.linkedUserCommunityUuid, transactionsTable.linkedUserGradidoId)
  return rows.flatMap((row) =>
    row.communityUuid && row.gradidoId
      ? [
          {
            sender: { communityUuid: row.communityUuid, gradidoId: row.gradidoId },
            count: row.count,
            latestId: row.latestId,
          },
        ]
      : [],
  )
}

/**
 * The thank-yous a member received since `since` and has not answered, newest first, at most
 * `limit`: RECEIVE bookings from a member of this server (the giver's `users` row is not `foreign`
 * -- the ones a member may react to), each with its giver, a deleted one too. An answer (F E-046)
 * is a reaction, or after the thank-you came: Gradido sent to the giver, or a message of the member's own in the
 * direct conversation of the two, not marked deleted.
 *
 * ⛔ A sending through a link (`transaction_link_id`) is no answer: it is booked when the other
 * person redeems the link, whenever the link was made.
 *
 * ⚠️ The conversation is joined, and its newest own message read backwards by id: looked up inside
 * the subquery it is searched anew for every message, and a plain NOT EXISTS on the messages reads
 * the whole conversation of a thank-you not answered yet.
 */
export async function dbSelectUnansweredThanks(
  member: ChatMemberRef & { id: number },
  since: Date,
  limit: number,
) {
  return prepared((tx) => {
    const userId = sql.placeholder('userId')
    const communityUuid = sql.placeholder('communityUuid')
    const gradidoId = sql.placeholder('gradidoId')
    const sentBack = aliasedTable(transactionsTable, 'sent_back')
    const own = aliasedTable(chatConversationMembersTable, 'own_membership')
    const givers = aliasedTable(chatConversationMembersTable, 'giver_membership')
    const direct = aliasedTable(chatConversationsTable, 'direct_conversation')
    const directConversationId = tx
      .select({ id: direct.id })
      .from(givers)
      .innerJoin(own, eq(own.conversationId, givers.conversationId))
      .innerJoin(direct, eq(direct.id, givers.conversationId))
      .where(
        and(
          eq(givers.communityUuid, usersTable.communityUuid),
          eq(givers.gradidoId, usersTable.gradidoId),
          eq(own.communityUuid, communityUuid),
          eq(own.gradidoId, gradidoId),
          eq(direct.kind, 'direct'),
        ),
      )
      .limit(1)
    const lastOwnMessageAt = tx
      .select({ createdAt: chatMessagesTable.createdAt })
      .from(chatMessagesTable)
      .where(
        and(
          eq(chatMessagesTable.conversationId, chatConversationsTable.id),
          eq(chatMessagesTable.senderCommunityUuid, communityUuid),
          eq(chatMessagesTable.senderGradidoId, gradidoId),
          isNull(chatMessagesTable.deletedAt),
        ),
      )
      .orderBy(desc(chatMessagesTable.id))
      .limit(1)
    return tx
      .select({
        id: transactionsTable.id,
        typeId: transactionsTable.typeId,
        userId: transactionsTable.userId,
        linkedUserId: usersTable.id,
        transactionLinkId: transactionsTable.transactionLinkId,
        transactionPictureId: transactionsTable.transactionPictureId,
        amount: transactionsTable.amount,
        memo: transactionsTable.memo,
        balanceDate: transactionsTable.balanceDate,
        giver: {
          communityUuid: usersTable.communityUuid,
          gradidoId: usersTable.gradidoId,
          alias: usersTable.alias,
          firstName: usersTable.firstName,
          lastName: usersTable.lastName,
        },
      })
      .from(transactionsTable)
      .innerJoin(usersTable, eq(usersTable.id, transactionsTable.linkedUserId))
      .leftJoin(chatConversationsTable, eq(chatConversationsTable.id, sql`${directConversationId}`))
      .where(
        and(
          eq(transactionsTable.userId, userId),
          eq(transactionsTable.typeId, TransactionTypeId.RECEIVE),
          gte(transactionsTable.balanceDate, sql.placeholder('since')),
          eq(usersTable.foreign, false),
          notExists(
            tx
              .select({ id: transactionReactionsTable.id })
              .from(transactionReactionsTable)
              .where(eq(transactionReactionsTable.transactionId, transactionsTable.id)),
          ),
          notExists(
            tx
              .select({ id: sentBack.id })
              .from(sentBack)
              .where(
                and(
                  eq(sentBack.userId, userId),
                  eq(sentBack.typeId, TransactionTypeId.SEND),
                  eq(sentBack.linkedUserId, transactionsTable.linkedUserId),
                  isNull(sentBack.transactionLinkId),
                  gt(sentBack.balanceDate, transactionsTable.balanceDate),
                ),
              ),
          ),
          sql`coalesce(${lastOwnMessageAt} <= ${transactionsTable.balanceDate}, true)`,
        ),
      )
      .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
      .limit(sql.placeholder('limit'))
  }).execute({
    userId: member.id,
    communityUuid: member.communityUuid,
    gradidoId: member.gradidoId,
    since,
    limit,
  })
}

export type UnansweredThanks = Awaited<ReturnType<typeof dbSelectUnansweredThanks>>[number]

/**
 * Marks as seen the transfers the member received from `partner` up to `upToId`: what their
 * conversation showed. The thread hands over the newest transfer it showed, and the older ones count
 * as seen with it. Answers how many were marked just now; already seen is no failure.
 *
 * Only the member's own RECEIVE bookings from that person are touched, whatever id is handed. The
 * pair is compared by the column's own collation.
 */
export async function dbMarkReceivedTransfersSeen(
  userId: number,
  partner: ChatMemberRef,
  upToId: number,
): Promise<number> {
  const result = await drizzleDb()
    .update(transactionsTable)
    .set({ seen: true })
    .where(
      and(
        unseenReceivedBy(userId),
        lte(transactionsTable.id, upToId),
        eq(transactionsTable.linkedUserCommunityUuid, partner.communityUuid),
        eq(transactionsTable.linkedUserGradidoId, partner.gradidoId),
      ),
    )
  // `seen = false` is part of the condition, so the matched rows are the ones marked just now.
  return result[0]?.affectedRows ?? 0
}

/**
 * Marks one transfer the member received as seen: they opened it in the booking list, or answered
 * it with a reaction (Chat E-086). Only that one: an older transfer from the same person stays
 * unread until it is seen itself. False where the id is no RECEIVE booking of the member's; already
 * seen is true.
 */
export async function dbMarkReceivedTransferSeen(
  userId: number,
  transactionId: number,
): Promise<boolean> {
  const result = await drizzleDb()
    .update(transactionsTable)
    .set({ seen: true })
    .where(
      and(
        eq(transactionsTable.id, transactionId),
        eq(transactionsTable.userId, userId),
        eq(transactionsTable.typeId, TransactionTypeId.RECEIVE),
      ),
    )
  // mysql2 connects with FOUND_ROWS: `affectedRows` counts the rows matched, so a transfer that
  // was already seen still answers true.
  return result[0]?.affectedRows === 1
}
