import { ContributionStatus } from '@enum/ContributionStatus'
import { IsBoolean, IsPositive, IsString } from 'class-validator'
import { ArgsType, Field, InputType, Int } from 'type-graphql'

import { isContributionStatusArray } from '@/graphql/validator/ContributionStatusArray'

@ArgsType()
@InputType()
export class SearchContributionsFilterArgs {
  @Field(() => [ContributionStatus], { nullable: true, defaultValue: null })
  @isContributionStatusArray()
  statusFilter?: ContributionStatus[] | null

  @Field(() => Int, { nullable: true })
  @IsPositive()
  userId?: number | null

  @Field(() => String, { nullable: true, defaultValue: '' })
  @IsString()
  query?: string | null

  @Field(() => Boolean, { nullable: true })
  @IsBoolean()
  hideResubmission?: boolean | null

  // The other side of it: only what waits for a resubmission still to come -- the line
  // "Außerdem: n auf Wiedervorlage" of the admin's start page, opened from there.
  @Field(() => Boolean, { nullable: true })
  @IsBoolean()
  onlyResubmission?: boolean | null

  // Group functions: filter by a single creation group, by its id, or by one of the tokens
  // (buildCreationGroupPredicate). Separate from `query`, so full-text search and group filter
  // work at the same time.
  @Field(() => String, { nullable: true, defaultValue: null })
  @IsString()
  creationGroup?: string | null

  @Field(() => Int, { nullable: true, defaultValue: null })
  @IsPositive()
  creationGroupId?: number | null
}
