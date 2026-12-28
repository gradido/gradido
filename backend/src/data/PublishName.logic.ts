import { gradidoIdOf } from 'core'
import { DbUser, User, UserSelect } from 'database'
import XRegExp from 'xregexp'
import { PublishNameType } from '@/graphql/enum/PublishNameType'

export class PublishNameLogic {
  // allowed characters for humhub usernames
  private usernameRegex: RegExp = XRegExp('[\\p{L}\\d_\\-@\\.]', 'g')

  constructor(private user: DbUser | User | UserSelect) {}

  private get gradidoId(): string {
    return gradidoIdOf(this.user).toString()
  }

  // remove character which are invalid for humhub username
  private filterOutInvalidChar(name: string) {
    return XRegExp.match(name, this.usernameRegex, 'all').join('')
  }

  /**
   * get unique username
   * @param publishNameType
   * @return the alias, reduced to what humhub accepts, for PUBLISH_NAME_ALIAS_OR_INITALS;
   * else the gradido id
   */
  public getUserIdentifier(publishNameType: PublishNameType): string {
    return this.isUsernameFromAlias(publishNameType) ? this.getUsernameFromAlias() : this.gradidoId
  }

  public getUsernameFromAlias(): string {
    return this.filterOutInvalidChar(this.user.alias)
  }

  public isUsernameFromAlias(publishNameType: PublishNameType): boolean {
    return PublishNameType.PUBLISH_NAME_ALIAS_OR_INITALS === publishNameType
  }
}
