// AI-GENERATED — not an architecture reference
import { UnansweredThanks } from 'database'
import { GradidoUnit } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'
import { ThankYouGreeting } from './ThankYouGreeting'
import { TransactionPicture } from './TransactionPicture'
import { User } from './User'

/** A thank-you received and not answered yet, as the tile "Dein Dank ist da." shows it. */
@ObjectType()
export class ThanksArrival {
  constructor(
    thanks: UnansweredThanks,
    linkedUser: User,
    greeting: ThankYouGreeting | null,
    picture: TransactionPicture | null,
  ) {
    this.id = thanks.id
    this.amount = thanks.amount
    this.memo = thanks.memo
    this.linkId = thanks.transactionLinkId
    this.linkedUser = linkedUser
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

  /** The giver. */
  @Field(() => User)
  linkedUser: User

  @Field(() => ThankYouGreeting, { nullable: true })
  greeting: ThankYouGreeting | null

  @Field(() => TransactionPicture, { nullable: true })
  picture: TransactionPicture | null
}
