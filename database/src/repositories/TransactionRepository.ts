import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/mysql-core'
import {
  TransactionTypeId,
  TransactionView,
  transactionViewSchema,
} from 'shared'
import * as v from 'valibot'
import {
  BookingCounterparty,
  COUNTERPARTY_TYPES,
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

export class TransactionRepository {
  
  async transactionsForViewDescFiltered(
    userId: number,
    limit: number,
    offset: number,
    counterparty: BookingCounterparty,
  ): Promise<TransactionView[]> {
    const rows = await prepared((tx) => {
      const userId = sql.placeholder('userId')
      const limit = sql.placeholder('limit')
      const offset = sql.placeholder('offset')
      const counterpartyGradidoId = sql.placeholder('counterpartyGradidoId')
      const counterpartyCommunityUuid = sql.placeholder('counterpartyCommunityUuid')
      const previousTransactionsTable = alias(transactionsTable, 'previous')
      return tx.select({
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
      })
        .from(transactionsTable)
        .leftJoin(
          previousTransactionsTable,
          eq(transactionsTable.previous, previousTransactionsTable.id),
        )
        .leftJoin(usersTable, eq(transactionsTable.linkedUserId, usersTable.id))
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
            inArray(transactionsTable.typeId, COUNTERPARTY_TYPES),
            eq(transactionsTable.linkedUserGradidoId, counterpartyGradidoId),
            eq(transactionsTable.linkedUserCommunityUuid, counterpartyCommunityUuid),
          ),
        )
        .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
        .offset(offset)
        .limit(limit)
    }).execute({userId, limit, offset, counterpartyGradidoId: counterparty.gradidoId, counterpartyCommunityUuid: counterparty.communityUuid})
    return v.parse(v.array(transactionViewSchema), rows)
  }

  async transactionsForViewDesc(
    userId: number,
    limit: number,
    offset: number,
  ): Promise<TransactionView[]> {
    const rows = await prepared((tx) => {
      const userId = sql.placeholder('userId')
      const limit = sql.placeholder('limit')
      const offset = sql.placeholder('offset')
      const previousTransactionsTable = alias(transactionsTable, 'previous')
      return tx.select({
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
      .where(eq(transactionsTable.userId, userId),
      )
      .orderBy(desc(transactionsTable.balanceDate), desc(transactionsTable.id))
      .offset(offset)
        .limit(limit)
    }).execute({userId, limit, offset})
    return v.parse(v.array(transactionViewSchema), rows)
  }
}

