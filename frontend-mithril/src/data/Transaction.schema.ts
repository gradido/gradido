// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { gddSchema } from './Gdd.schema'

/** The member's balance in GDD and GDT. */
export const balanceSchema = v.object({
  // null: the server could not ask the GDT server, or GDT is off -- no amount, not 0
  balance: v.object({ balance: gddSchema, balanceGDT: v.nullable(v.number()) }),
})

export const communityStatisticsSchema = v.object({
  communityStatistics: v.object({ totalUsers: v.number() }),
})
