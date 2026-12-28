// AI-GENERATED — not an architecture reference
import { TransactionView, Uuid } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'

/**
 * The counterparty of a booking: what the list shows of them and reaches them by. ⛔ Not the real
 * name: of it only the colour of the circle goes out (NU-017, NU-019).
 */
@ObjectType()
export class UserView {
  constructor(member: NonNullable<TransactionView['linkedUser']> & { communityName?: string }) {
    this.communityUuid = member.communityUuid
    this.gradidoID = member.gradidoID
    this.alias = member.alias
    this.avatarColorIndex = member.avatarColorIndex
    this.avatarUpdatedAt = member.avatarUpdatedAt ?? null
    this.communityName = member.communityName ?? null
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

  @Field(() => String, { nullable: true })
  communityName: string | null
}
