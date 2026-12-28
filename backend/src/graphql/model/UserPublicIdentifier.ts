// AI-GENERATED — not an architecture reference

import { UserSelect } from 'database'
import { Uuid } from 'shared'
import { Field, ObjectType } from 'type-graphql'

/** Who a member is to everybody, also to somebody without a login: nothing else of the user row. */
@ObjectType()
export class UserPublicIdentifier {
  constructor(user: Pick<UserSelect, 'gradidoId' | 'alias'>) {
    this.gradidoID = user.gradidoId
    this.alias = user.alias
  }

  @Field(() => String)
  gradidoID: Uuid

  @Field(() => String)
  alias: string
}
