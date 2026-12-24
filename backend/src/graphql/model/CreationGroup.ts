import type { CreationGroupWithoutDates } from 'database'
import { Field, Int, ObjectType } from 'type-graphql'

// Group functions: a canonical creation group (stored WITHOUT the leading '#').
@ObjectType()
export class CreationGroup {
  constructor(dbCreationGroup: CreationGroupWithoutDates) {
    this.id = dbCreationGroup.id
    this.tag = dbCreationGroup.tag
    this.name = dbCreationGroup.name
  }

  @Field(() => Int)
  id: number

  @Field(() => String)
  tag: string

  @Field(() => String, { nullable: true })
  name: string | null
}
