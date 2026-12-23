// AI-GENERATED — not an architecture reference
import { UserView } from '@model/UserView'
import { FieldResolver, Resolver, Root } from 'type-graphql'
import { communityNameOf } from './util/communities'

@Resolver(() => UserView)
export class UserViewResolver {
  @FieldResolver(() => String, { nullable: true })
  communityName(@Root() member: UserView): Promise<string | null> {
    return communityNameOf(member)
  }
}
