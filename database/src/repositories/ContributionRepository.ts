import { and, desc, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import { GradidoUnit, getCreationMonths, MAX_CREATION_AMOUNT } from 'shared'
import { contributionsTable, prepared } from '..'

export class ContributionRepository {
  async openCreationSumPerUser(
    ids: number[],
    timezoneOffset: number,
    includePending = true,
  ): Promise<Map<number, GradidoUnit[]>> {
    const rows = await prepared((tx) => {
      const ids = sql.placeholder('ids')
      const includePending = sql.placeholder('includePending')
      return tx
        .select({
          month: sql<number>`month(${contributionsTable.contributionDate})`,
          userId: contributionsTable.userId,
          sum: sql<GradidoUnit>`sum(${contributionsTable.amount})`,
        })
        .from(contributionsTable)
        .where(
          and(
            inArray(contributionsTable.userId, ids),
            gte(
              contributionsTable.contributionDate,
              sql`last_day(curdate() - interval 3 month) + interval 1 day`,
            ),
            isNull(contributionsTable.deletedAt),
            isNull(contributionsTable.deniedAt),
            !includePending ? isNotNull(contributionsTable.confirmedAt) : undefined,
          ),
        )
        .groupBy(sql`month`, contributionsTable.userId)
        .orderBy(desc(contributionsTable.contributionDate))
    }).execute({ ids, includePending })
    const months = getCreationMonths(timezoneOffset)
    const maxCreationGdd = GradidoUnit.fromGradidoCent(MAX_CREATION_AMOUNT)
    const result = new Map<number, GradidoUnit[]>()
    for (const userId of ids) {
      result.set(userId, new Array(3).fill(maxCreationGdd))
    }
    for (const row of rows) {
      if (!row.userId) {
        continue
      }
      const monthIndex = months.findIndex((value) => row.month === value)
      if (monthIndex > 2 || monthIndex < 0) {
        throw new Error(
          'Index Out of Bounds, please check getCreationMonths and sql query use the same months',
        )
      }
      const openCreation = result.get(row.userId)
      if (!openCreation) {
        throw new Error('Missing array after initalizing all before')
      }
      openCreation[monthIndex] = maxCreationGdd.subtract(row.sum)
    }
    return result
  }
}
