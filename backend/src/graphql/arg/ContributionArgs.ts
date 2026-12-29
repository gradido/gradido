import { Matches, MaxLength, MinLength } from 'class-validator'
import { FILE_LINK, FILE_LINK_MAX_CHARS, GradidoUnit, MEMO_MAX_CHARS, MEMO_MIN_CHARS } from 'shared'
import { ArgsType, Field, InputType, Int } from 'type-graphql'
import { isValidDateString } from '@/graphql/validator/DateString'
import { IsPositiveGradidoUnit } from '@/graphql/validator/GradidoUnit'

@InputType()
@ArgsType()
export class ContributionArgs {
  @Field(() => GradidoUnit)
  @IsPositiveGradidoUnit()
  amount: GradidoUnit

  @Field(() => String)
  @MaxLength(MEMO_MAX_CHARS)
  @MinLength(MEMO_MIN_CHARS)
  memo: string

  @Field(() => String)
  @isValidDateString()
  contributionDate: string

  // Group functions: the creation groups chosen, by id; unknown ones are ignored. Optional and
  // non-blocking. Not sent: on submission none, on a change the groups stay as they are -- a
  // client that sends none would otherwise empty them; `[]` takes them away.
  @Field(() => [Int], { nullable: true })
  creationGroupIds?: number[] | null

  // A link to files, for the member and the moderation: beside the memo, which the community's list
  // shows. Not sent: on a change it stays; null takes it away.
  @Field(() => String, { nullable: true })
  @MaxLength(FILE_LINK_MAX_CHARS)
  @Matches(FILE_LINK)
  fileLink?: string | null
}
