import { Balance } from '@model/Balance'
import {
  dbTransactionCountFromUser,
  dbTransactionLinkNotRedeemedCountFromUser,
  getLastTransaction,
  usersRepro,
} from 'database'
import { GradidoUnit } from 'shared'
import { Authorized, Ctx, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { Context, getUser } from '@/server/context'
import { GdtResolver } from './GdtResolver'

@Resolver()
export class BalanceResolver {
  @Authorized([RIGHTS.BALANCE])
  @Query(() => Balance)
  async balance(@Ctx() context: Context): Promise<Balance> {
    const user = getUser(context)
    const now = new Date()

    let balanceGDT: number | null = null
    if (context.role?.hasRight(RIGHTS.GDT_BALANCE)) {
      if (!context.balanceGDT) {
        const gdtResolver = new GdtResolver()
        balanceGDT = await gdtResolver.gdtBalance(context)
      } else {
        balanceGDT = context.balanceGDT
      }
    }

    const lastTransaction = context.lastTransaction
      ? context.lastTransaction
      : await getLastTransaction(user.id)

    // No balance found
    if (!lastTransaction) {
      return new Balance({
        balance: new GradidoUnit(0n),
        balanceGDT,
        count: 0,
        linkCount: 0,
        openLinkCount: 0,
      })
    }

    const [count, { balance, linkCount: openLinkCount }, linkCount] = await Promise.all([
      context.transactionCount != null
        ? context.transactionCount
        : dbTransactionCountFromUser(user.id),
      usersRepro().balanceAt(user.id, now),
      // Deliberately unfiltered by validUntil: this is the number the list of links pages
      // against, and that list shows the expired ones as well. The count of links that can
      // still be redeemed is openLinkCount below.
      dbTransactionLinkNotRedeemedCountFromUser(user.id),
    ])

    const newBalance = new Balance({
      balance,
      balanceGDT,
      count,
      linkCount,
      openLinkCount,
    })

    return newBalance
  }
}
