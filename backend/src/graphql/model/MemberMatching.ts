// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { Field, ObjectType } from 'type-graphql'
import { GmsUserAuthenticationResult } from './GmsUserAuthenticationResult'
import { MatchingEntry } from './MatchingEntry'

/**
 * What the wallet's map needs to show the matching of another member. Not where they live: the
 * map takes their place from the GMS, which holds the one the member chose to be found at.
 */
@ObjectType()
export class MemberMatching {
  @Field(() => String)
  gradidoID: Uuid

  @Field(() => String)
  alias: string

  @Field(() => GmsUserAuthenticationResult)
  access: GmsUserAuthenticationResult

  @Field(() => [MatchingEntry])
  entries: MatchingEntry[]
}
