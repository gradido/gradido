import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/mysql-core'
import {
  GradidoUnit,
  getCreationDates,
  MAX_CREATION_AMOUNT,
  Order,
  TransactionTypeId,
  TransactionView,
  transactionViewSchema,
} from 'shared'
import {
  BookingCounterparty,
  COUNTERPARTY_TYPES,
  contributionsTable,
  drizzleDb,
  foreignMemberAvatarDatesTable,
  prepared,
  ThankYouGreetingPictureRendition,
  thankYouCardsTable,
  thankYouGreetingPicturesTable,
  thankYouGreetingsTable,
  transactionLinksTable,
  transactionPicturesTable,
  transactionReactionsTable,
  transactionsTable,
  userAvatarsTable,
  usersTable,
} from '..'
import * as v from 'valibot'

export class TransactionRepository {
  /**
   * What the member can still create in each of the client's three open months, oldest first.
   * Denied and deleted contributions do not count, pending ones only with `includePending`.
   */
  async transactionsForView(
    userId: number,
    limit: number,
    offset: number,
    order: Order,
    counterparty?: BookingCounterparty,
  ): Promise<TransactionView[]> {
    const drizzleOrder = order === Order.ASC ? asc : desc
    const previousTransactionsTable = alias(transactionsTable, 'previous')
    const rows = await drizzleDb()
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
          duration: sql<number>`
            TIME_TO_SEC(TIMEDIFF(
              ${transactionsTable.balanceDate},
              ${transactionsTable.decayStart}
            ))
          `,
        },
        memo: transactionsTable.memo,
        linkedUser: {
          communityUuid: transactionsTable.linkedUserCommunityUuid,
          gradidoID: usersTable.gradidoId,
          alias: usersTable.alias,
          avatarUpdatedAt: sql<Date | null>`
            CASE
              WHEN ${usersTable.foreign} THEN ${foreignMemberAvatarDatesTable.avatarUpdatedAt}
              ELSE ${userAvatarsTable.updatedAt}
            END
          `,
        },
        linkId: transactionsTable.transactionLinkId,
        viaThankYouCard: sql<boolean>`${transactionsTable.thankYouCardId} IS NOT NULL`,
        thankYouCardLabel: thankYouCardsTable.label,
        greeting: {
          motif: thankYouGreetingsTable.motif,
          line: thankYouGreetingsTable.line,
          hasPicture: sql<boolean>`${thankYouGreetingPicturesTable.id} IS NOT NULL`,
        },
        picture: {
          motif: transactionPicturesTable.motif,
          hasPicture: sql<boolean>`${transactionsTable.transactionPictureId} IS NOT NULL`,
        },
        reaction: transactionReactionsTable.emoji,
        // change, after reaction can go over to another community
        canReact: sql<boolean>`
          ${transactionsTable.typeId} = ${TransactionTypeId.RECEIVE}
          AND NOT ${usersTable.foreign} 
        `,
        // change, after reaction can go over to another community
        answered: sql<boolean>`
          ${transactionsTable.typeId} = ${TransactionTypeId.RECEIVE}
          AND NOT ${usersTable.foreign} 
        `,
      })
      .from(transactionsTable)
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
          eq(
            transactionsTable.linkedUserCommunityUuid,
            foreignMemberAvatarDatesTable.communityUuid,
          ),
          eq(transactionsTable.linkedUserGradidoId, foreignMemberAvatarDatesTable.gradidoId),
        ),
      )
      .leftJoin(
        userAvatarsTable,
        and(
          eq(usersTable.foreign, false),
          eq(userAvatarsTable.userId, transactionsTable.linkedUserId),
        ),
      )
      .leftJoin(thankYouCardsTable, eq(thankYouCardsTable.id, transactionsTable.thankYouCardId))
      .leftJoin(
        transactionLinksTable,
        eq(transactionsTable.transactionLinkId, transactionLinksTable.id),
      )
      .leftJoin(
        thankYouGreetingsTable,
        eq(transactionLinksTable.code, thankYouGreetingsTable.transactionLinkCode),
      )
      .leftJoin(
        thankYouGreetingPicturesTable,
        and(
          eq(transactionLinksTable.code, thankYouGreetingPicturesTable.transactionLinkCode),
          eq(thankYouGreetingPicturesTable.rendition, ThankYouGreetingPictureRendition.SMALL),
        ),
      )
      .leftJoin(
        transactionPicturesTable,
        eq(transactionsTable.transactionPictureId, transactionPicturesTable.id),
      )
      .leftJoin(
        transactionReactionsTable,
        eq(transactionsTable.id, transactionReactionsTable.transactionId),
      )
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
    return v.parse(v.array(transactionViewSchema), rows)
  }

  /** openCreationSums for several members at once. Every id asked for is in the answer. */
  async openCreationSumPerUser(
    ids: number[],
    timezoneOffset: number,
    includePending = true,
  ): Promise<Map<number, GradidoUnit[]>> {
    const result = new Map<number, GradidoUnit[]>()
    if (ids.length === 0) {
      return result
    }
    const [start] = getCreationDates(timezoneOffset)
    const rows = await prepared((tx) => {
      const ids = sql.placeholder('ids')
      // the first day of the client's oldest open month
      const start = sql.param(sql.placeholder('start'), contributionsTable.contributionDate)
      const includePending = sql.placeholder('includePending')
      return tx
        .select({
          // 0 for the oldest of the three months, 2 for the client's current one
          monthIndex:
            sql`period_diff(extract(year_month from ${contributionsTable.contributionDate}), extract(year_month from ${start}))`
              .mapWith(Number)
              .as('monthIndex'),
          userId: contributionsTable.userId,
          sum: sql`sum(${contributionsTable.amount})`.mapWith(contributionsTable.amount),
        })
        .from(contributionsTable)
        .where(
          and(
            // a placeholder for the whole list: drizzle writes `in ?` for it, and mysql2 fills in `1, 2, 3`,
            // both without parentheses
            inArray(contributionsTable.userId, sql`(${ids})`),
            gte(contributionsTable.contributionDate, start),
            lt(contributionsTable.contributionDate, sql`${start} + interval 3 month`),
            isNull(contributionsTable.deletedAt),
            isNull(contributionsTable.deniedAt),
            // decided in SQL: the query is prepared once for both values
            sql`(${includePending} or ${contributionsTable.confirmedAt} is not null)`,
          ),
        )
        .groupBy(sql`monthIndex`, contributionsTable.userId)
    }).execute({ ids, start, includePending })
    const maxCreationGdd = GradidoUnit.fromGradidoCent(MAX_CREATION_AMOUNT)
    for (const userId of ids) {
      result.set(userId, new Array(3).fill(maxCreationGdd))
    }
    for (const row of rows) {
      if (!row.userId) {
        continue
      }
      const openCreation = result.get(row.userId)
      if (!openCreation) {
        throw new Error('Missing array after initalizing all before')
      }
      openCreation[row.monthIndex] = maxCreationGdd.subtract(row.sum)
    }
    return result
  }
}
/* 
export class NativeTransactionRepository extends TransactionRepository {
  constructor(private readonly native: NativeTransactionQueries) {
    super()
  }

  override async openCreationSums(
    userId: number,
    timezoneOffset: number,
    includePending = true,
  ): Promise<GradidoUnit[]> {
    const [start] = getCreationDates(timezoneOffset)
    const open = await this.native.openCreationSums(
      userId,
      start.getTime(),
      MAX_CREATION_AMOUNT,
      includePending,
    )
    return open.map((amount) => new GradidoUnit(amount))
  }
}
*/
