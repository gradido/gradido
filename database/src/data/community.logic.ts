import { eq } from 'drizzle-orm'
import { CommunityIdentifier, Uuid, urlSchema } from 'shared'
import * as v from 'valibot'
import { communitiesTable } from '../schemas'

export function eqCommunityIdentifier(communityIdentifier: CommunityIdentifier) {
  if (communityIdentifier instanceof Uuid) {
    return eq(communitiesTable.communityUuid, communityIdentifier)
  }
  if (typeof communityIdentifier !== 'string') {
    return eq(communitiesTable.publicKey, communityIdentifier)
  }
  const isUrl = v.safeParse(urlSchema, communityIdentifier)
  if (isUrl.success) {
    return eq(communitiesTable.url, isUrl.output)
  }
  return eq(communitiesTable.name, communityIdentifier)
}
