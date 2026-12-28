// AI-GENERATED — not an architecture reference
import { GradidoUnit, getCreationDates } from 'shared'
import { hasNativeMysql, NativeContributionQueries, NativeDatabase } from 'shared-native'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { ContributionsInsert, contributionsTable } from '../schemas'
import { ContributionRepository, NativeContributionRepository } from './ContributionRepository'

const db = AppDatabase.getInstance()
let native: NativeDatabase | undefined

const ALICE = 201
const BOB = 202
// files nothing
const CAROL = 203

const [twoMonthsAgo, lastMonth, thisMonth] = getCreationDates(0)
const threeMonthsAgo = new Date(twoMonthsAgo.getTime() - 86_400_000)
const nextMonth = new Date(thisMonth.getFullYear(), thisMonth.getMonth() + 1, 1)
const thisMonthNextYear = new Date(thisMonth.getFullYear() + 1, thisMonth.getMonth(), 1)

const contribution = (
  userId: number,
  contributionDate: Date,
  amount: number,
  extra: Partial<ContributionsInsert> = {},
): ContributionsInsert => ({
  userId,
  contributionDate,
  amount: GradidoUnit.fromNumber(amount),
  memo: 'Ich habe im Garten geholfen',
  ...extra,
})

const gdd = (...amounts: number[]) => amounts.map((amount) => GradidoUnit.fromNumber(amount))

// the offset of a client whose clock stands in the middle of the month `months` from now
const offsetOfClientIn = (months: number): number => {
  const now = new Date()
  const clientNow = new Date(now.getFullYear(), now.getMonth() + months, 15)
  return Math.round((now.getTime() - clientNow.getTime()) / 60_000)
}

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  const now = new Date()
  await drizzleDb()
    .insert(contributionsTable)
    .values([
      contribution(ALICE, thisMonth, 100.5),
      contribution(ALICE, thisMonth, 50, { confirmedAt: now }),
      contribution(ALICE, thisMonth, 10, { deniedAt: now }),
      contribution(ALICE, thisMonth, 20, { deletedAt: now }),
      contribution(ALICE, lastMonth, 200, { confirmedAt: now }),
      contribution(ALICE, twoMonthsAgo, 300),
      contribution(ALICE, threeMonthsAgo, 400),
      contribution(BOB, lastMonth, 1000),
      contribution(BOB, nextMonth, 30),
      contribution(BOB, thisMonthNextYear, 40),
    ])
  native = hasNativeMysql
    ? new NativeDatabase({
        host: CONFIG.DB_HOST,
        port: CONFIG.DB_PORT,
        user: CONFIG.DB_USER,
        password: CONFIG.DB_PASSWORD,
        database: CONFIG.DB_DATABASE,
      })
    : undefined
})

afterAll(async () => {
  native?.close()
  await db.destroy()
})

describe.each([
  ['drizzle', () => new ContributionRepository()],
  ...(hasNativeMysql
    ? [
        [
          'native',
          () => new NativeContributionRepository(new NativeContributionQueries(native!)),
        ] as const,
      ]
    : []),
] as const)('ContributionRepository, %s', (_, make) => {
  it('answers what is open per month, oldest first', async () => {
    expect(await make().openCreationSums(ALICE, 0)).toEqual(gdd(700, 800, 849.5))
  })

  it('counts only confirmed contributions without the pending ones, whatever was asked before', async () => {
    const repository = make()
    const withPending = await repository.openCreationSums(ALICE, 0)
    expect(await repository.openCreationSums(ALICE, 0, false)).toEqual(gdd(1000, 800, 950))
    expect(await repository.openCreationSums(ALICE, 0)).toEqual(withPending)
  })

  it('leaves out a month the client no longer has open', async () => {
    // the client is in the next month already: two months ago is none of its three months
    expect(await make().openCreationSums(ALICE, offsetOfClientIn(1))).toEqual(gdd(800, 849.5, 1000))
  })

  it('counts the oldest month of a client who is still in the month before', async () => {
    expect(await make().openCreationSums(ALICE, offsetOfClientIn(-1))).toEqual(gdd(600, 700, 800))
  })

  it('leaves out what is dated after the open months, also in the same month of another year', async () => {
    expect(await make().openCreationSums(BOB, 0)).toEqual(gdd(1000, 0, 1000))
  })

  it('answers the full amounts for a member without contributions', async () => {
    expect(await make().openCreationSums(CAROL, 0)).toEqual(gdd(1000, 1000, 1000))
  })
})

describe('ContributionRepository.openCreationSumPerUser', () => {
  const repository = new ContributionRepository()

  it('answers every member asked for, each with their own sums', async () => {
    expect(await repository.openCreationSumPerUser([ALICE, BOB, CAROL], 0)).toEqual(
      new Map([
        [ALICE, gdd(700, 800, 849.5)],
        [BOB, gdd(1000, 0, 1000)],
        [CAROL, gdd(1000, 1000, 1000)],
      ]),
    )
  })

  it('counts a member once who is asked for twice', async () => {
    expect(await repository.openCreationSumPerUser([BOB, BOB], 0)).toEqual(
      new Map([[BOB, gdd(1000, 0, 1000)]]),
    )
  })

  it('answers nothing for no member', async () => {
    expect(await repository.openCreationSumPerUser([], 0)).toEqual(new Map())
  })
})
