// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'

/** A member of another community as this server has stored them (dbSelectForeignUsersPage). */
@ObjectType()
export class ForeignUser {
  @Field(() => Int)
  userId: number

  // the pair that names a member everywhere
  @Field(() => String)
  gradidoID: Uuid

  @Field(() => String)
  communityUuid: Uuid

  @Field(() => String, { nullable: true })
  communityName: string | null

  @Field(() => String)
  alias: string

  @Field(() => String, { nullable: true })
  firstName: string | null

  @Field(() => String, { nullable: true })
  lastName: string | null

  @Field(() => Date)
  createdAt: Date

  @Field(() => Date, { nullable: true })
  deletedAt: Date | null
}

@ObjectType()
export class SearchForeignUsersResult {
  @Field(() => Int)
  userCount: number

  @Field(() => [ForeignUser])
  userList: ForeignUser[]
}
