import { Uuid } from 'shared'
import { CommunityAccountIdentifier } from './CommunityAccountIdentifier'
export class AccountIdentifier {
  communityTopicId: string
  communityId: string
  account?: CommunityAccountIdentifier
  seed?: string // used for deferred transfers

  constructor(
    communityTopicId: string,
    communityUuid: Uuid,
    input: CommunityAccountIdentifier | string,
  ) {
    if (input instanceof CommunityAccountIdentifier) {
      this.account = input
    } else {
      this.seed = input
    }
    this.communityTopicId = communityTopicId
    // sent to the dlt-connector as JSON: the text form
    this.communityId = communityUuid.toString()
  }
}
