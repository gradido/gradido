// AI-GENERATED — not an architecture reference
import { UnansweredThanks } from 'database'
import { avatarColorIndex, GradidoUnit, Uuid } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'
import { ThankYouGreeting } from './ThankYouGreeting'
import { TransactionPicture } from './TransactionPicture'

/**
 * The giver of a thank-you: what the tile shows of them and reaches them by. ⛔ Not the real name:
 * of it only the colour of the circle goes out (NU-017, NU-019).
 */
@ObjectType()
export class ThanksGiver {
  constructor(giver: UnansweredThanks['giver'], avatarUpdatedAt: Date | null) {
    this.communityUuid = giver.communityUuid
    this.gradidoID = giver.gradidoId
    this.alias = giver.alias
    this.avatarColorIndex = avatarColorIndex(giver.firstName, giver.lastName)
    this.avatarUpdatedAt = avatarUpdatedAt
  }

  @Field(() => String)
  communityUuid: Uuid

  @Field(() => String)
  gradidoID: Uuid

  @Field(() => String)
  alias: string

  @Field(() => Int)
  avatarColorIndex: number

  /** When their picture last changed, null where there is none to show. */
  @Field(() => Date, { nullable: true })
  avatarUpdatedAt: Date | null
}

/** A thank-you received and not answered yet, as the tile "Dein Dank ist da." shows it. */
@ObjectType()
export class ThanksArrival {
  constructor(
    thanks: UnansweredThanks,
    avatarUpdatedAt: Date | null,
    greeting: ThankYouGreeting | null,
    picture: TransactionPicture | null,
  ) {
    this.id = thanks.id
    this.amount = thanks.amount
    this.memo = thanks.memo
    this.linkId = thanks.transactionLinkId
    this.linkedUser = new ThanksGiver(thanks.giver, avatarUpdatedAt)
    this.greeting = greeting
    this.picture = picture
  }

  /** The member's own RECEIVE booking: what setTransactionReaction is asked with. */
  @Field(() => Int)
  id: number

  @Field(() => GradidoUnit)
  amount: GradidoUnit

  @Field(() => String)
  memo: string

  @Field(() => Int, { nullable: true })
  linkId: number | null

  @Field(() => ThanksGiver)
  linkedUser: ThanksGiver

  @Field(() => ThankYouGreeting, { nullable: true })
  greeting: ThankYouGreeting | null

  @Field(() => TransactionPicture, { nullable: true })
  picture: TransactionPicture | null
}
