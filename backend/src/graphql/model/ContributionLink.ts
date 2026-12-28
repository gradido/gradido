import { ContributionLinksSelect, ContributionLink as dbContributionLink } from 'database'
import { GradidoUnit } from 'shared'
import { Field, Int, ObjectType } from 'type-graphql'
import { CONFIG } from '@/config'
import { LogError } from '@/server/LogError'

@ObjectType()
export class ContributionLink {
  constructor(contributionLink: dbContributionLink | ContributionLinksSelect) {
    // TODO: set column to NOT NULL
    if (contributionLink.amount == null) {
      throw new LogError('Amount is empty')
    }
    this.id = contributionLink.id
    this.amount = contributionLink.amount
    this.name = contributionLink.name
    this.memo = contributionLink.memo
    this.createdAt = contributionLink.createdAt
    this.deletedAt = contributionLink.deletedAt
    this.validFrom = contributionLink.validFrom
    this.validTo = contributionLink.validTo
    this.maxAmountPerMonth = contributionLink.maxAmountPerMonth
    this.cycle = contributionLink.cycle
    this.maxPerCycle = contributionLink.maxPerCycle
    this.code = contributionLink.code
    this.link = CONFIG.COMMUNITY_REDEEM_CONTRIBUTION_URL + this.code
  }

  @Field(() => Int)
  id: number

  @Field(() => GradidoUnit)
  amount: GradidoUnit

  @Field(() => String)
  name: string

  @Field(() => String)
  memo: string

  @Field(() => String)
  code: string

  @Field(() => String)
  link: string

  @Field(() => Date)
  createdAt: Date

  @Field(() => Date, { nullable: true })
  deletedAt: Date | null

  @Field(() => Date, { nullable: true })
  validFrom: Date | null

  @Field(() => Date, { nullable: true })
  validTo: Date | null

  @Field(() => GradidoUnit, { nullable: true })
  maxAmountPerMonth: GradidoUnit | null

  @Field(() => String)
  cycle: string

  @Field(() => Int)
  maxPerCycle: number
}
