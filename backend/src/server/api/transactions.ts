import {
  dbCountTransactionsByUserId,
  dbTransactionLinkNotRedeemedCountFromUser,
  getForeignCommunities,
  getHomeCommunityDrizzle,
  transactionsRepro,
  usersRepro,
} from 'database'
import {
  avatarColorIndex,
  GradidoUnit,
  TransactionListParameter,
  TransactionView,
  transactionListResultSchema,
} from 'shared'
import * as v from 'valibot'
import { bookingCounterparty } from '@/graphql/resolver/util/counterparty'
import { communityDbUser } from '@/util/communityUser'

/** The counterparty of a booking, with the name of their community. */
type LinkedUser = NonNullable<TransactionView['linkedUser']> & { communityName?: string }

// what a creation is booked with: the community, by its name
export const communityStandIn = {
  foreign: false,
  communityUuid: communityDbUser.communityUuid,
  gradidoID: communityDbUser.gradidoID,
  alias: communityDbUser.alias,
  avatarColorIndex: avatarColorIndex(communityDbUser.firstName, communityDbUser.lastName),
  avatarUpdatedAt: undefined,
}

/**
 * A page of the member's booking list, the newest first, with the balance and the link counts:
 * what GET /api/transactions and the GraphQL query `transactionList` answer with, each in its
 * own form. Narrowed to a counterparty, the decay up to now and the open links stay out: both
 * are about the whole account.
 */
export async function readTransactionList(
  id: number,
  {
    currentPage,
    pageSize,
    counterpartyGradidoId,
    counterpartyCommunityUuid,
  }: TransactionListParameter,
): Promise<{
  now: Date
  views: (TransactionView & { linkedUser: LinkedUser | null })[]
  /** communityStandIn with the name of the home community */
  communityUser: LinkedUser
  count: number
  balance: GradidoUnit
  linkCount: number
  openLinkCount: number
  /** the first page of the whole account: its newest booking is decayed up to now */
  wholeAccountFirstPage: boolean
  /** what the open links hold back, decayed to now */
  linkHold: GradidoUnit
  /** the open links' amounts, negated; 0 for links that hold nothing back. Whole account only */
  openLinksAmount: GradidoUnit | undefined
}> {
  const now = new Date()
  const offset = (currentPage - 1) * pageSize
  const counterparty = counterpartyGradidoId
    ? await bookingCounterparty({
        gradidoID: counterpartyGradidoId,
        communityUuid: counterpartyCommunityUuid,
      })
    : undefined
  const [
    views,
    count,
    { balance, linkCount: openLinkCount, linkHold, linkAmount },
    linkCount,
    homeCommunity,
    foreignCommunities,
  ] = await Promise.all([
    counterparty
      ? transactionsRepro().transactionsForViewDescFiltered(id, pageSize, offset, counterparty)
      : transactionsRepro().transactionsForViewDesc(id, pageSize, offset),
    dbCountTransactionsByUserId(id, counterparty),
    usersRepro().balanceAt(id, now),
    dbTransactionLinkNotRedeemedCountFromUser(id),
    getHomeCommunityDrizzle(),
    getForeignCommunities(),
  ])
  const wholeAccountFirstPage = currentPage === 1 && !counterparty && views.length > 0
  let openLinksAmount: GradidoUnit | undefined
  if (wholeAccountFirstPage) {
    if (linkHold.isPositive()) {
      openLinksAmount = linkAmount.negated()
    } else if (linkCount > 0) {
      openLinksAmount = new GradidoUnit(0n)
    }
  }
  for (const view of views) {
    // legacy rounding of old bookings: the decay is what makes balance, amount and previous
    // balance add up on the screen, TransactionResolver.transactionList explains why
    view.decay.decay = view.balance
      .subtract(view.amount)
      .subtract(view.previousBalance ?? new GradidoUnit(0n))
  }
  const withCommunityName = (user: NonNullable<TransactionView['linkedUser']>): LinkedUser => ({
    ...user,
    communityName:
      (user.foreign ? foreignCommunities.get(user.communityUuid.key) : homeCommunity)?.name ??
      undefined,
  })
  return {
    now,
    // in place: the type learns that every linked user has the community's name now
    views: views.map((view) =>
      Object.assign(view, { linkedUser: view.linkedUser && withCommunityName(view.linkedUser) }),
    ),
    communityUser: withCommunityName(communityStandIn),
    count,
    balance,
    linkCount,
    openLinkCount,
    wholeAccountFirstPage,
    linkHold,
    openLinksAmount,
  }
}

/**
 * GET /api/transactions: readTransactionList, with the decay up to now and the open links as
 * fields of their own. The GDT sum has its own route.
 */
export async function listTransactions(
  { id }: { id: number },
  params: TransactionListParameter,
): Promise<v.InferInput<typeof transactionListResultSchema>> {
  const list = await readTransactionList(id, params)
  const last = list.views[0]
  const decay = list.wholeAccountFirstPage
    ? last.balance.calculateDecay(last.balanceDate, list.now)
    : undefined
  return {
    balance: list.balance,
    count: list.count,
    linkCount: list.linkCount,
    openLinkCount: list.openLinkCount,
    decayToNow: decay && {
      decay: decay.decay,
      start: decay.start ?? undefined,
      end: decay.end ?? undefined,
      duration: decay.duration ?? undefined,
      balance: decay.balance.subtract(list.linkHold),
    },
    openLinksAmount: list.openLinksAmount,
    // in place: the type learns that every view has a user now
    transactions: list.views.map((view) =>
      Object.assign(view, { linkedUser: view.linkedUser ?? list.communityUser }),
    ),
  }
}
