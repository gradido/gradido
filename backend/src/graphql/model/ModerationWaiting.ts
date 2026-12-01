// AI-GENERATED — not an architecture reference
import { Field, Int, ObjectType } from 'type-graphql'

/**
 * What is open in the moderator's own groups ("Meine Gruppen", MG3): the numbers at "Schöpfung" and
 * "Support" in the admin's menu, for the two numbers at "Admin" in the wallet's menu. A number is
 * null where it is not the caller's to count.
 */
@ObjectType()
export class ModerationWaiting {
  // open creations, waiting for the moderation or the member (PENDING, IN_PROGRESS), no
  // resubmission to come
  @Field(() => Int, { nullable: true })
  creations: number | null

  // open support requests, waiting for the moderation or the member (OPEN, IN_PROGRESS), no
  // resubmission to come; null without the right to handle them
  @Field(() => Int, { nullable: true })
  supportTickets: number | null
}
