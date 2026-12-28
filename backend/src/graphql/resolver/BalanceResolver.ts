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
import { gdtBalanceOfUser } from './GdtResolver'

@Resolver()
export class BalanceResolver {
  @Authorized([RIGHTS.BALANCE])
  @Query(() => Balance)
  async balance(@Ctx() context: Context): Promise<Balance> {
    const user = getUser(context)
    const now = new Date()

    const balanceGDT = context.role?.hasRight(RIGHTS.GDT_BALANCE)
      ? await gdtBalanceOfUser(user.id)
      : null

    const lastTransaction = await getLastTransaction(user.id)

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
      dbTransactionCountFromUser(user.id),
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
