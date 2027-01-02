// AI-GENERATED — not an architecture reference
import { ContributionStatus, dbCountContributions } from 'database'
import {
  CommunityContributionsResult,
  ContributionsParameter,
  Order,
  OwnContributionsResult,
} from 'shared'
import {
  communityContributionsPage,
  ownContributionsPage,
} from '@/graphql/resolver/ContributionResolver'
import {
  creationGroupsOfCommunityList,
  creationGroupsOfOwnList,
} from '@/graphql/resolver/CreationGroupResolver'

// the page and the filter as the GraphQL queries take them: the wallet asks the newest first
function pageOf({
  currentPage,
  pageSize,
  query,
  creationGroup,
  creationGroupId,
}: ContributionsParameter) {
  return {
    pagination: { currentPage, pageSize, order: Order.DESC },
    filter: {
      query: query ?? null,
      creationGroup: creationGroup ?? null,
      creationGroupId: creationGroupId ?? null,
    },
  }
}

/**
 * GET /api/contributions/own: a page of the member's own contributions, as the GraphQL query
 * `listContributions`, with `withGroups` the groups of `myContributionCreationGroups`.
 */
export async function ownContributions(
  { id }: { id: number },
  parameter: ContributionsParameter,
): Promise<OwnContributionsResult> {
  const { pagination, filter } = pageOf(parameter)
  const [page, groups] = await Promise.all([
    ownContributionsPage(id, pagination, filter),
    parameter.withGroups ? creationGroupsOfOwnList(id) : undefined,
  ])
  return { count: page.contributionCount, contributions: page.contributionList, groups }
}

/**
 * GET /api/contributions/community: a page of the community's contributions, as the GraphQL query
 * `listAllContributions`, with `withGroups` the groups of `communityCreationGroups`.
 */
export async function communityContributions(
  _member: unknown,
  parameter: ContributionsParameter,
): Promise<CommunityContributionsResult> {
  const { pagination, filter } = pageOf(parameter)
  const [page, groups] = await Promise.all([
    communityContributionsPage(pagination, filter),
    parameter.withGroups ? creationGroupsOfCommunityList() : undefined,
  ])
  return {
    count: page.contributionCount,
    windowMonths: page.windowMonths,
    contributions: page.contributionList,
    groups,
  }
}

/** GET /api/contributions/in-progress-count: as the GraphQL query `countContributionsInProgress`. */
export async function contributionsInProgress({ id }: { id: number }) {
  return {
    count: await dbCountContributions({ userId: id, statuses: [ContributionStatus.IN_PROGRESS] }),
  }
}
