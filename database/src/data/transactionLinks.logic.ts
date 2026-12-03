/** Open transaction links from a user, calculate decay to target date and return Link Summary*/

import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit } from 'shared'
import { AppDatabase, DrizzleTransaction } from '../AppDatabase'
import {
  transactionLinksBlockedAmounts,
  transactionLinksPendingFromUserOrderByIdASCDrizzle,
} from '../queries/transactionLinks'

export interface TransactionLinksDecayedResult {
  sumHoldAvailableDecayedAmount: GradidoUnit
  sumAmount: GradidoUnit
  transactionLinkCount: number
}

export const transactionLinksDecayed = async (
  userId: number,
  date: Date,
  tx?: DrizzleTransaction | MySql2Database,
): Promise<TransactionLinksDecayedResult> => {
  const summary: TransactionLinksDecayedResult = {
    sumHoldAvailableDecayedAmount: new GradidoUnit(0n),
    sumAmount: new GradidoUnit(0n),
    transactionLinkCount: 0,
  }
  let lastId = 0
  let transactionLinks: transactionLinksBlockedAmounts[] = []
  const batchSize = AppDatabase.getInstance().getDefaultBatchSize()

  do {
    transactionLinks = await transactionLinksPendingFromUserOrderByIdASCDrizzle(
      userId,
      batchSize,
      lastId,
      date,
      tx,
    )
    if (!transactionLinks.length) {
      break
    }
    lastId = transactionLinks[transactionLinks.length - 1].id
    summary.transactionLinkCount += transactionLinks.length
    for (const tx of transactionLinks) {
      if (!tx.amount || !tx.holdAvailableAmount) {
        throw new Error(`NULL amount and/or holdAvailableAmount on transaction_links: ${tx.id}`)
      }
      summary.sumAmount = summary.sumAmount.add(tx.amount)
      const decayed = tx.holdAvailableAmount.decayed(tx.createdAt, date)
      summary.sumHoldAvailableDecayedAmount = summary.sumHoldAvailableDecayedAmount.add(decayed)
    }
  } while (transactionLinks.length === batchSize)

  return summary
}
