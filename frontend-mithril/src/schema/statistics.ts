import * as v from 'valibot'

export const communityStatisticsSchema = v.object({
  communityStatistics: v.object({ totalUsers: v.number() }),
})
export type CommunityStatistics = v.InferOutput<typeof communityStatisticsSchema>
