// AI-GENERATED — not an architecture reference
import { IsBoolean, IsUUID } from 'class-validator'
import { ArgsType, Field } from 'type-graphql'

// TODO: replace the class-validator decorators with a valibot schema

/** The group, and whether what waits unread in it counts in the caller's number at "Chat". */
@ArgsType()
export class SetChatGroupCountsInMenuArgs {
  @Field(() => String)
  @IsUUID('4')
  groupUuid: string

  @Field(() => Boolean)
  @IsBoolean()
  countsInMenu: boolean
}
