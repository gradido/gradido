// AI-GENERATED — not an architecture reference
import * as v from 'valibot'
import { gddSchema } from './Gdd.schema'

/** The booking list as `transactionList` answers it: its balance, as yet. */
export const transactionListSchema = v.object({
  transactionList: v.object({
    // no GDT is none
    balance: v.object({ balance: gddSchema, balanceGDT: v.nullable(v.number(), 0) }),
  }),
})

export const communityStatisticsSchema = v.object({
  communityStatistics: v.object({ totalUsers: v.number() }),
})
