import {
  AppDatabase,
  DrizzleTransaction,
  dbTransactionLinkRedeemed,
  transactionLinksBlockedAmounts,
  transactionLinksPendingFromUserOrderByIdASCDrizzle,
} from 'database'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit } from 'shared'
import { removeLargeThankYouGreetingPicture } from './ThankYouGreetingPicture.logic'

export async function storeLinkAsRedeemed(
  transactionLink: { id: number; code: string },
  redeemedBy: number,
  redeemedAt: Date,
): Promise<boolean> {
  dbTransactionLinkRedeemed(transactionLink.id, redeemedBy, redeemedAt)
  // The thank-you is accepted: the large rendition of a greeting's own picture has served the
  // page the link opened as, and goes -- on this way of accepting, from another community, as
  // on redeemTransactionLink's. After the mark is written, and it never throws; most links have
  // no picture.
  await removeLargeThankYouGreetingPicture(transactionLink.code)
  return true
}

export interface TransactionLinksDecayedResult {
  sumHoldAvailableDecayedAmount: GradidoUnit
  sumAmount: GradidoUnit
  transactionLinkCount: number
}

type HeldLink = Pick<
  transactionLinksBlockedAmounts,
  'id' | 'amount' | 'holdAvailableAmount' | 'createdAt'
>

/** Adds the links' amounts and their holds, decayed from their creation to `date`, to `summary`. */
export function addDecayedLinks(
  summary: TransactionLinksDecayedResult,
  links: HeldLink[],
  date: Date,
): void {
  summary.transactionLinkCount += links.length
  for (const link of links) {
    if (!link.amount || !link.holdAvailableAmount) {
      throw new Error(`NULL amount and/or holdAvailableAmount on transaction_links: ${link.id}`)
    }
    summary.sumAmount = summary.sumAmount.add(link.amount)
    summary.sumHoldAvailableDecayedAmount = summary.sumHoldAvailableDecayedAmount.add(
      link.holdAvailableAmount.decayed(link.createdAt, date),
    )
  }
}

/** The user's links pending at `date`, read in batches: their sums, the holds decayed to `date`. */
export async function transactionLinksDecayed(
  userId: number,
  date: Date,
  tx?: DrizzleTransaction | MySql2Database,
): Promise<TransactionLinksDecayedResult> {
  const summary: TransactionLinksDecayedResult = {
    sumHoldAvailableDecayedAmount: new GradidoUnit(0n),
    sumAmount: new GradidoUnit(0n),
    transactionLinkCount: 0,
  }
  const batchSize = AppDatabase.getInstance().getDefaultBatchSize()
  let lastId = 0
  let links: transactionLinksBlockedAmounts[]
  do {
    links = await transactionLinksPendingFromUserOrderByIdASCDrizzle(
      userId,
      batchSize,
      lastId,
      date,
      tx,
    )
    if (!links.length) {
      break
    }
    lastId = links[links.length - 1].id
    addDecayedLinks(summary, links, date)
  } while (links.length === batchSize)
  return summary
}
