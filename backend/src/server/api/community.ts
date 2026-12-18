// AI-GENERATED — not an architecture reference
import { AdminUser } from '@model/AdminUser'
import { dbFindAdminUsersPage, dbSelectCreationGroups } from 'database'
import { CommunityFactsResult, Order } from 'shared'

// every member with a role on one page: a community has a handful
const STAFF_PAGE_SIZE = 100

/**
 * GET /api/community-facts: every group, and who administers and moderates the community, as the
 * GraphQL queries `creationGroups` and `searchAdminUsers` (the first page of 100, by alias).
 */
export async function communityFacts(): Promise<CommunityFactsResult> {
  const [creationGroups, [staff]] = await Promise.all([
    dbSelectCreationGroups(),
    dbFindAdminUsersPage(1, STAFF_PAGE_SIZE, Order.ASC),
  ])
  return { creationGroups, staff: staff.map((user) => new AdminUser(user)) }
}
