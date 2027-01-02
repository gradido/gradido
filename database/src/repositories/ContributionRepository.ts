import { and, gte, inArray, isNull, lt, sql } from 'drizzle-orm'
import { GradidoUnit, getCreationDates, MAX_CREATION_AMOUNT } from 'shared'
import { NativeContributionQueries } from 'shared-native'
import { contributionsTable, DrizzleTransaction, prepared } from '..'

/**
 * What the services read about contributions, at `AppDatabase.getInstance().contributions`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeContributionRepository instead.
 */
export class ContributionRepository {
  /**
   * What the member can still create in each of the client's three open months, oldest first.
   * Denied and deleted contributions do not count, pending ones only with `includePending`.
   */
  async openCreationSums(
    userId: number,
    timezoneOffset: number,
    includePending = true,
    tx?: DrizzleTransaction,
  ): Promise<GradidoUnit[]> {
    const sums = await this.openCreationSumPerUser([userId], timezoneOffset, includePending, tx)
    return sums.get(userId)!
  }

  /** openCreationSums for several members at once. Every id asked for is in the answer. */
  async openCreationSumPerUser(
    ids: number[],
    timezoneOffset: number,
    includePending = true,
    tx?: DrizzleTransaction,
  ): Promise<Map<number, GradidoUnit[]>> {
    const result = new Map<number, GradidoUnit[]>()
    if (ids.length === 0) {
      return result
    }
    const [start] = getCreationDates(timezoneOffset)
    const rows = await prepared((tx) => {
      const ids = sql.placeholder('ids')
      // the first day of the client's oldest open month
      const start = sql.param(sql.placeholder('start'), contributionsTable.contributionDate)
      const includePending = sql.placeholder('includePending')
      return tx
        .select({
          // 0 for the oldest of the three months, 2 for the client's current one
          monthIndex:
            sql`period_diff(extract(year_month from ${contributionsTable.contributionDate}), extract(year_month from ${start}))`
              .mapWith(Number)
              .as('monthIndex'),
          userId: contributionsTable.userId,
          sum: sql`sum(${contributionsTable.amount})`.mapWith(contributionsTable.amount),
        })
        .from(contributionsTable)
        .where(
          and(
            // a placeholder for the whole list: drizzle writes `in ?` for it, and mysql2 fills in `1, 2, 3`,
            // both without parentheses
            inArray(contributionsTable.userId, sql`(${ids})`),
            gte(contributionsTable.contributionDate, start),
            lt(contributionsTable.contributionDate, sql`${start} + interval 3 month`),
            isNull(contributionsTable.deletedAt),
            isNull(contributionsTable.deniedAt),
            // decided in SQL: the query is prepared once for both values
            sql`(${includePending} or ${contributionsTable.confirmedAt} is not null)`,
          ),
        )
        .groupBy(sql`monthIndex`, contributionsTable.userId)
    }, tx).execute({ ids, start, includePending })
    const maxCreationGdd = GradidoUnit.fromGradidoCent(MAX_CREATION_AMOUNT)
    for (const userId of ids) {
      result.set(userId, new Array(3).fill(maxCreationGdd))
    }
    for (const row of rows) {
      if (!row.userId) {
        continue
      }
      const openCreation = result.get(row.userId)
      if (!openCreation) {
        throw new Error('Missing array after initalizing all before')
      }
      openCreation[row.monthIndex] = maxCreationGdd.subtract(row.sum)
    }
    return result
  }
}

/**
 * ContributionRepository with the read for one member, which every wallet asks for, in C++, on
 * libuv's thread pool. Lists come from the admin only, and C++ is no faster there.
 */
export class NativeContributionRepository extends ContributionRepository {
  constructor(private readonly native: NativeContributionQueries) {
    super()
  }

  override async openCreationSums(
    userId: number,
    timezoneOffset: number,
    includePending = true,
    tx?: DrizzleTransaction,
  ): Promise<GradidoUnit[]> {
    if (tx) {
      return super.openCreationSums(userId, timezoneOffset, includePending, tx)
    }
    const [start] = getCreationDates(timezoneOffset)
    const open = await this.native.openCreationSums(
      userId,
      start.getTime(),
      MAX_CREATION_AMOUNT,
      includePending,
    )
    return open.map((amount) => new GradidoUnit(amount))
  }
}
