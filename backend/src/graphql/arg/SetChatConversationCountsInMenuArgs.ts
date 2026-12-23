// AI-GENERATED — not an architecture reference
import { MemberAvatarRefInput } from '@input/MemberAvatarRefInput'
import { IsBoolean, ValidateNested } from 'class-validator'
import { ArgsType, Field } from 'type-graphql'

// TODO: replace the class-validator decorators with a valibot schema

/** The conversation with this member, and whether it counts in the caller's number at "Chat". */
@ArgsType()
export class SetChatConversationCountsInMenuArgs {
  @Field(() => MemberAvatarRefInput)
  @ValidateNested()
  ref: MemberAvatarRefInput

  @Field(() => Boolean)
  @IsBoolean()
  countsInMenu: boolean
}
