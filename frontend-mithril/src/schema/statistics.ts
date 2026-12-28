import { type CommunityStatisticsResult, communityStatisticsResultSchema } from 'shared/browser'

/** The answer of GET /api/community-statistics. */
export type CommunityStatistics = CommunityStatisticsResult
export { communityStatisticsResultSchema as communityStatisticsSchema }
