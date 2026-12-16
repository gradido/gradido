// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, ObjectType } from 'type-graphql'

/** A person the member keeps a picture of (AS-023), without the picture. */
@ObjectType()
export class KeptPicturePair {
  @Field(() => String)
  gradidoID: Uuid

  @Field(() => String)
  communityUuid: Uuid
}
