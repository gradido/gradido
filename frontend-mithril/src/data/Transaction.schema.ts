// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

/** An amount as the server sends it -- a decimal as text, to lose no digit on the way -- as a number. */
export const gddSchema = v.pipe(v.string(), v.decimal(), v.transform(Number))

/** The member's balance in GDD, as GET /api/balance answers. */
export const balanceSchema = v.object({ balance: gddSchema })

/** The member's GDT sum, as GET /api/gdt-balance answers. */
export const gdtBalanceSchema = v.object({
  // null: the server could not ask the GDT server, or GDT is off -- no amount, not 0
  balanceGDT: v.nullable(v.number()),
})

export const communityStatisticsSchema = v.object({
  communityStatistics: v.object({ totalUsers: v.number() }),
})
