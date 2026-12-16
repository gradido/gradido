// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, ObjectType } from 'type-graphql'

/**
 * A member's own note, with what it is about: a person by the pair (`communityUuid`, `gradidoID`),
 * or a group by `groupUuid` -- the other fields null. For the search of the contacts page.
 */
@ObjectType()
export class UserNote {
  @Field(() => String, { nullable: true })
  communityUuid: Uuid | null

  @Field(() => String, { nullable: true })
  gradidoID: Uuid | null

  @Field(() => String, { nullable: true })
  groupUuid: Uuid | null

  @Field(() => String)
  note: string
}
