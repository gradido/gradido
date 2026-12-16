// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, ObjectType } from 'type-graphql'

/** The uuid pair that names a member -- what a favourite IS, as stored. */
@ObjectType()
export class MemberRef {
  constructor(communityUuid: Uuid, gradidoID: Uuid) {
    this.communityUuid = communityUuid
    this.gradidoID = gradidoID
  }

  @Field(() => String)
  communityUuid: Uuid

  @Field(() => String)
  gradidoID: Uuid
}
