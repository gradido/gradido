import { and, desc, eq, inArray, isNull, SQL, sql } from 'drizzle-orm'
import { alias, SubqueryWithSelection } from 'drizzle-orm/mysql-core'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit, TransactionTypeId, TransactionView, transactionViewSchema } from 'shared'
import { NativeTransactionQueries, NativeTransactionRow } from 'shared-native'
import * as v from 'valibot'
import { DrizzleTransaction, prepared } from '../AppDatabase'
import { BookingCounterparty, COUNTERPARTY_TYPES } from '../queries/transactions'
import {
  foreignMemberAvatarDatesTable,
  thankYouCardsTable,
  thankYouGreetingsTable,
  transactionLinksTable,
  transactionPicturesTable,
  transactionReactionsTable,
  transactionsTable,
  userAvatarsTable,
  usersTable,
} from '../schemas/drizzle.schema'

type Database = DrizzleTransaction | MySql2Database
type PageOfIds = SubqueryWithSelection<{ id: typeof transactionsTable.id }, 'page'>

const previousTransactionsTable = alias(transactionsTable, 'previous')
const linkedTransactionsTable = alias(transactionsTable, 'linked')
const receivedReactionsTable = alias(transactionReactionsTable, 'received_reaction')
const sentReactionsTable = alias(transactionReactionsTable, 'sent_reaction')

/**
 * The member's booking list, a page at a time, the newest first. Each list is one prepared
 * statement: prepared() keeps a statement by the source text of its builder, so a builder that
 * branched on an argument would hand every caller the branch prepared first. The lists share the
 * parts of their builders instead.
 */
export class TransactionRepository {
  async transactionsForViewDescFiltered(
    userId: number,
    limit: number,
    offset: number,
    counterparty: BookingCounterparty,
  ): Promise<TransactionView[]> {
    const rows = await prepared((tx) =>
      this.selectTransactionViews(
        tx,
        this.pageOfIds(
          tx,
          and(
            eq(transactionsTable.userId, sql.placeholder('userId')),
            inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
            eq(transactionsTable.linkedUserGradidoId, sql.placeholder('counterpartyGradidoId')),
            eq(
              transactionsTable.linkedUserCommunityUuid,
              sql.placeholder('counterpartyCommunityUuid'),
            ),
          ),
        ),
      ),
    ).execute({
      userId,
      limit,
      offset,
      counterpartyGradidoId: counterparty.gradidoId,
      counterpartyCommunityUuid: counterparty.communityUuid,
    })
    return v.parse(v.array(transactionViewSchema), rows)
  }

  async transactionsForViewDesc(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<TransactionView[]> {
    const rows = await prepared((tx) =>
      this.selectTransactionViews(
        tx,
        this.pageOfIds(tx, eq(transactionsTable.userId, sql.placeholder('userId'))),
      ),
    ).execute({ userId, limit, offset })
    return v.parse(v.array(transactionViewSchema), rows)
  }

  /**
   * The ids of the page alone, over idx_user_balance_date_id: joined before the limit, MariaDB
   * joined every booking of the member and sorted them all.
   */
  private pageOfIds(tx: Database, where: SQL | undefined): PageOfIds {
    return tx
      .select({ id: transactionsTable.id })
      .from(transactionsTable)
      .where(where)
      .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
      .offset(sql.placeholder('offset'))
      .limit(sql.placeholder('limit'))
      .as('page')
  }

  /** A TransactionView row for each booking of `page`, with all the list shows of it. */
  private selectTransactionViews(tx: Database, page: PageOfIds) {
    return (
      tx
        .select({
          id: transactionsTable.id,
          typeId: transactionsTable.typeId,
          amount: transactionsTable.amount,
          balance: transactionsTable.balance,
          balanceDate: transactionsTable.balanceDate,
          previousBalance: previousTransactionsTable.balance,
          decay: {
            decay: transactionsTable.decay,
            start: transactionsTable.decayStart,
            end: transactionsTable.balanceDate,
            // whole seconds; TIME_TO_SEC of a datetime(3) difference comes as a decimal string
            duration: sql<number | null>`
            TIMESTAMPDIFF(SECOND, ${transactionsTable.decayStart}, ${transactionsTable.balanceDate})
          `.mapWith(Number),
          },
          memo: transactionsTable.memo,
          linkedUser: {
            // all from the users row, so drizzle makes linkedUser null where there is none
            communityUuid: usersTable.communityUuid,
            gradidoID: usersTable.gradidoId,
            alias: usersTable.alias,
            // a member here only where they show their picture to members (mayBeShownToMembers)
            avatarUpdatedAt: sql<Date | null>`
            CASE
              WHEN ${usersTable.foreign} THEN ${foreignMemberAvatarDatesTable.avatarUpdatedAt}
              WHEN ${usersTable.avatarVisibleToMembers} AND ${usersTable.deletedAt} IS NULL
                THEN ${userAvatarsTable.updatedAt}
            END
          `
              // the column's mapping, which takes the wall clock for UTC; bare, it read in the process' zone
              .mapWith(userAvatarsTable.updatedAt),
            foreign: usersTable.foreign,
            // for the colour of the circle, the schema keeps them
            firstName: usersTable.firstName,
            lastName: usersTable.lastName,
          },
          linkId: transactionsTable.transactionLinkId,
          viaThankYouCard: sql<boolean>`${transactionsTable.thankYouCardId} IS NOT NULL`.mapWith(
            Boolean,
          ),
          thankYouCardLabel: thankYouCardsTable.label,
          // first a column that is NULL only without a row: drizzle leaves out the object by it,
          // and the schema the id. Without a motif the greeting carries a photo.
          greeting: {
            id: thankYouGreetingsTable.id,
            motif: thankYouGreetingsTable.motif,
            line: thankYouGreetingsTable.line,
            hasPicture: sql<boolean>`${thankYouGreetingsTable.motif} IS NULL`.mapWith(Boolean),
          },
          picture: {
            id: transactionPicturesTable.id,
            motif: transactionPicturesTable.motif,
            hasPicture: sql<boolean>`${transactionPicturesTable.motif} IS NULL`.mapWith(Boolean),
          },
          reaction: sql<
            string | null
          >`COALESCE(${receivedReactionsTable.emoji}, ${sentReactionsTable.emoji})`,
          // change, after reaction can go over to another community
          // IS FALSE: no users row (NULL) is no member here either
          canReact: sql<boolean>`
          ${transactionsTable.typeId} = ${TransactionTypeId.RECEIVE}
          AND ${usersTable.foreign} IS FALSE
        `.mapWith(Boolean),
        })
        .from(page)
        .innerJoin(transactionsTable, eq(transactionsTable.id, page.id))
        .leftJoin(
          previousTransactionsTable,
          eq(transactionsTable.previous, previousTransactionsTable.id),
        )
        .leftJoin(
          usersTable,
          and(
            eq(transactionsTable.linkedUserId, usersTable.id),
            inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
          ),
        )
        .leftJoin(
          foreignMemberAvatarDatesTable,
          and(
            eq(usersTable.foreign, true),
            eq(usersTable.communityUuid, foreignMemberAvatarDatesTable.communityUuid),
            eq(usersTable.gradidoId, foreignMemberAvatarDatesTable.gradidoId),
          ),
        )
        .leftJoin(
          userAvatarsTable,
          and(
            eq(usersTable.foreign, false),
            eq(userAvatarsTable.userId, transactionsTable.linkedUserId),
          ),
        )
        // the name the owner gave their card, on their own SEND row alone: the till's RECEIVE row
        // says only that a card was used
        .leftJoin(
          thankYouCardsTable,
          and(
            eq(transactionsTable.typeId, TransactionTypeId.SEND),
            eq(thankYouCardsTable.id, transactionsTable.thankYouCardId),
          ),
        )
        // the greeting of a link made by the booking's sender here (greetingOfBooking): on a
        // RECEIVE row from afar the link id is the other server's
        .leftJoin(
          transactionLinksTable,
          and(
            eq(transactionsTable.transactionLinkId, transactionLinksTable.id),
            sql`${transactionLinksTable.userId} = CASE
            WHEN ${transactionsTable.typeId} = ${TransactionTypeId.SEND} THEN ${transactionsTable.userId}
            WHEN ${transactionsTable.typeId} = ${TransactionTypeId.RECEIVE} AND ${usersTable.foreign} IS FALSE
              THEN ${transactionsTable.linkedUserId}
          END`,
          ),
        )
        .leftJoin(
          thankYouGreetingsTable,
          eq(transactionLinksTable.code, thankYouGreetingsTable.transactionLinkCode),
        )
        // a transfer's picture; a booking made from a link has a greeting or nothing
        // (transactionPictureIdOf)
        .leftJoin(
          transactionPicturesTable,
          and(
            inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
            isNull(transactionsTable.transactionLinkId),
            eq(transactionsTable.transactionPictureId, transactionPicturesTable.id),
          ),
        )
        .leftJoin(
          linkedTransactionsTable,
          eq(transactionsTable.linkedTransactionId, linkedTransactionsTable.id),
        )
        .leftJoin(receivedReactionsTable, this.reactionToThisReceive())
        .leftJoin(sentReactionsTable, this.reactionToThisSend())
        .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
    )
  }

  /**
   * The reaction to a transfer between two members here hangs on the RECEIVE row. A SEND row gets
   * it through the RECEIVE row it names, and only where that one names the SEND row back. Two joins,
   * not one with OR: an OR join can use no index and reads all reactions for every row.
   */
  private reactionToThisReceive() {
    return and(
      sql`${usersTable.foreign} IS FALSE`,
      eq(transactionsTable.typeId, TransactionTypeId.RECEIVE),
      eq(receivedReactionsTable.transactionId, transactionsTable.id),
    )
  }

  private reactionToThisSend() {
    return and(
      sql`${usersTable.foreign} IS FALSE`,
      eq(transactionsTable.typeId, TransactionTypeId.SEND),
      eq(linkedTransactionsTable.linkedTransactionId, transactionsTable.id),
      eq(sentReactionsTable.transactionId, linkedTransactionsTable.id),
    )
  }
}

/** TransactionRepository with its reads in C++, on libuv's thread pool. */
export class NativeTransactionRepository extends TransactionRepository {
  constructor(private readonly native: NativeTransactionQueries) {
    super()
  }

  override async transactionsForViewDescFiltered(
    userId: number,
    limit: number,
    offset: number,
    counterparty: BookingCounterparty,
  ): Promise<TransactionView[]> {
    const rows = await this.native.transactionsForViewDescFiltered(
      userId,
      limit,
      offset,
      counterparty.gradidoId.bytes,
      counterparty.communityUuid.bytes,
    )
    return v.parse(v.array(transactionViewSchema), rows.map(withGradidoUnits))
  }

  override async transactionsForViewDesc(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<TransactionView[]> {
    const rows = await this.native.transactionsForViewDesc(userId, limit, offset)
    return v.parse(v.array(transactionViewSchema), rows.map(withGradidoUnits))
  }
}

/** The native side hands out the amounts as GradidoUnit's bigint; the row is fresh, so in place. */
function withGradidoUnits(row: NativeTransactionRow) {
  Object.assign(row.decay, { decay: new GradidoUnit(row.decay.decay) })
  return Object.assign(row, {
    amount: new GradidoUnit(row.amount),
    balance: new GradidoUnit(row.balance),
    previousBalance: row.previousBalance === null ? null : new GradidoUnit(row.previousBalance),
  })
}
