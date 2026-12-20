// AI-GENERATED — not an architecture reference
import { ThanksArrival } from '@model/ThanksArrival'
import { ThankYouGreeting } from '@model/ThankYouGreeting'
import { TransactionPicture } from '@model/TransactionPicture'
import { User } from '@model/User'
import {
  dbFindMemberAvatarTimestamps,
  dbFindUsersByIds,
  dbSelectLastOwnDirectMessageAtByPartner,
  dbSelectThankYouGreetingsByLinkIds,
  dbSelectTransactionPictureHeads,
  dbSelectUnansweredThanks,
} from 'database'
import { Authorized, Ctx, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { greetingLinkIdsOf, greetingOfBooking } from '@/data/Transaction.logic'
import { transactionPictureIdOf, transactionPictureIdsOf } from '@/data/TransactionPicture.logic'
import { Context, getUser } from '@/server/context'
import { chatMemberKey } from './util/chatMemberUsers'
import { callerOf } from './util/chatRequest'

/** How long a thank-you counts as just arrived: seven days. */
const THANKS_ARRIVAL_HOLDS_MS = 7 * 24 * 60 * 60 * 1000

/** More than the three the tile shows: the wallet leaves out those put aside on the device. */
const THANKS_ARRIVALS_MAX = 10

@Resolver()
export class ThanksArrivalResolver {
  /**
   * The thank-yous the member received in the last seven days and has not answered since, newest
   * first: no reaction, no Gradido sent back, no message to the giver in their direct
   * conversation (F E-046).
   */
  @Authorized([RIGHTS.TRANSACTION_LIST])
  @Query(() => [ThanksArrival])
  async thanksArrivals(@Ctx() context: Context): Promise<ThanksArrival[]> {
    const received = await dbSelectUnansweredThanks(
      getUser(context).id,
      new Date(Date.now() - THANKS_ARRIVAL_HOLDS_MS),
      THANKS_ARRIVALS_MAX,
    )
    const lastOwnMessages = await dbSelectLastOwnDirectMessageAtByPartner(
      callerOf(context),
      received.map(({ giver }) => giver),
    )
    const lastOwnMessageAt = new Map(
      lastOwnMessages.map((found) => [chatMemberKey(found.partner), found.lastOwnMessageAt]),
    )
    const unanswered = received.filter(({ giver, balanceDate }) => {
      const writtenAt = lastOwnMessageAt.get(chatMemberKey(giver))
      return !writtenAt || writtenAt <= balanceDate
    })

    const giverIds = [...new Set(unanswered.map(({ linkedUserId }) => linkedUserId))]
    // dbSelectUnansweredThanks answers thank-yous from members of this server only.
    const membersHere = new Set(giverIds)
    const [giverRows, avatarDates, greetings, pictureHeads] = await Promise.all([
      dbFindUsersByIds(giverIds, { withDeleted: true }),
      dbFindMemberAvatarTimestamps(giverIds),
      dbSelectThankYouGreetingsByLinkIds(greetingLinkIdsOf(unanswered, membersHere)),
      dbSelectTransactionPictureHeads(transactionPictureIdsOf(unanswered)),
    ])
    const givers = new Map(
      giverRows.map((row) => {
        const giver = new User(row)
        giver.avatarUpdatedAt = avatarDates.get(row.id) ?? null
        return [row.id, giver] as const
      }),
    )

    return unanswered.flatMap((thanks) => {
      const giver = givers.get(thanks.linkedUserId)
      if (!giver) {
        return []
      }
      const greeting = greetingOfBooking(thanks, membersHere, greetings)
      const pictureId = transactionPictureIdOf(thanks)
      const picture = pictureHeads.find((head) => head.id === pictureId)
      return new ThanksArrival(
        thanks,
        giver,
        greeting ? new ThankYouGreeting(greeting) : null,
        picture ? new TransactionPicture(picture) : null,
      )
    })
  }
}
