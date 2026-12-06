import { decimalStringSchema } from 'shared/browser'
import * as v from 'valibot'

/** An amount as the server sends it -- a decimal as text, to lose no digit on the way -- as a number. */
export const gddSchema = v.pipe(decimalStringSchema, v.transform(Number))

export const communityStatisticsSchema = v.object({
  communityStatistics: v.object({ totalUsers: v.number() }),
})
