import { Uuid } from 'shared'

export class CommunityAccountIdentifier {
  // for community user, uuid and communityUuid used
  userUuid: string
  accountNr: number

  constructor(userUuid: Uuid, accountNr: number = 1) {
    // sent to the dlt-connector as JSON: the text form
    this.userUuid = userUuid.toString()
    this.accountNr = accountNr
  }
}
