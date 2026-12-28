// AI-GENERATED — not an architecture reference
import { ThanksArrival } from '@model/ThanksArrival'
import { ThankYouGreeting } from '@model/ThankYouGreeting'
import { TransactionPicture } from '@model/TransactionPicture'
import {
  dbFindMemberAvatarTimestamps,
  dbSelectThankYouGreetingsByLinkIds,
  dbSelectTransactionPictureHeads,
  dbSelectUnansweredThanks,
} from 'database'
import { Authorized, Ctx, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { greetingLinkIdsOf, greetingOfBooking } from '@/data/Transaction.logic'
import { transactionPictureIdOf, transactionPictureIdsOf } from '@/data/TransactionPicture.logic'
import { Context, getUser } from '@/server/context'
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
    const unanswered = await dbSelectUnansweredThanks(
      { id: getUser(context).id, ...callerOf(context) },
      new Date(Date.now() - THANKS_ARRIVAL_HOLDS_MS),
      THANKS_ARRIVALS_MAX,
    )
    const giverIds = [...new Set(unanswered.map(({ linkedUserId }) => linkedUserId))]
    // dbSelectUnansweredThanks answers thank-yous from members of this server only.
    const membersHere = new Set(giverIds)
    const [avatarDates, greetings, pictureHeads] = await Promise.all([
      dbFindMemberAvatarTimestamps(giverIds),
      dbSelectThankYouGreetingsByLinkIds(greetingLinkIdsOf(unanswered, membersHere)),
      dbSelectTransactionPictureHeads(transactionPictureIdsOf(unanswered)),
    ])

    return unanswered.map((thanks) => {
      const greeting = greetingOfBooking(thanks, membersHere, greetings)
      const pictureId = transactionPictureIdOf(thanks)
      const picture = pictureHeads.find((head) => head.id === pictureId)
      return new ThanksArrival(
        thanks,
        avatarDates.get(thanks.linkedUserId) ?? null,
        greeting ? new ThankYouGreeting(greeting) : null,
        picture ? new TransactionPicture(picture) : null,
      )
    })
  }
}
