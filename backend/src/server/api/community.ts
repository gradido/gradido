// AI-GENERATED — not an architecture reference
import { AdminUser } from '@model/AdminUser'
import { dbFindAdminUsersPage, dbSelectReachableCommunities, getCreationGroups } from 'database'
import {
  CommunityFactsResult,
  FEDERATION_AUTHENTICATION_TIMEOUT_MS,
  Order,
  ReachableCommunitiesResult,
} from 'shared'

// every member with a role on one page: a community has a handful
const STAFF_PAGE_SIZE = 100

/**
 * GET /api/community-facts: every group, and who administers and moderates the community, as the
 * GraphQL queries `creationGroups` and `searchAdminUsers` (the first page of 100, by alias).
 */
export async function communityFacts(): Promise<CommunityFactsResult> {
  const [creationGroups, { users: staff }] = await Promise.all([
    getCreationGroups(),
    dbFindAdminUsersPage(1, STAFF_PAGE_SIZE, Order.ASC),
  ])
  return { creationGroups, staff: staff.map((user) => new AdminUser(user)) }
}

/** GET /api/reachable-communities: the GraphQL query `reachableCommunities`. */
export async function reachableCommunities(): Promise<ReachableCommunitiesResult> {
  const communities = await dbSelectReachableCommunities(FEDERATION_AUTHENTICATION_TIMEOUT_MS)
  return communities.map(({ foreign, communityUuid, name, description, url }) => ({
    foreign,
    uuid: communityUuid,
    name,
    description,
    url,
  }))
}
