// AI-GENERATED — not an architecture reference
import { hasNativeMysql, NativeDatabase, NativeUserQueries } from 'shared-native'
import { User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { dbFindLastTransactionBalance } from '../queries/transactions'
import { createCommunity } from '../seeds/community'
import { creationFactory, nMonthsBefore } from '../seeds/factory/creation'
import { transactionLinkFactory } from '../seeds/factory/transactionLink'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { peterLustig } from '../seeds/users/peter-lustig'
import { NativeUserRepository, UserRepository } from './UserRepository'

const db = AppDatabase.getInstance()
// what both implementations answer the same for: the drizzle one is the reference
const reference = new UserRepository()
let native: NativeDatabase | undefined
let bibi: DbUser
let peter: DbUser
// neither bookings nor links
let bob: DbUser
// with milliseconds, which the decay of the native side has to count like GradidoUnit does
const time = new Date(Date.now() - 1234)

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  await createCommunity(false)
  bibi = await userFactory(bibiBloxberg)
  peter = await userFactory(peterLustig)
  bob = await userFactory(bobBaumeister)
  await creationFactory(
    {
      email: bibi.emailContact.email,
      amount: 1000,
      memo: 'Herzlich Willkommen bei Gradido!',
      contributionDate: nMonthsBefore(new Date()),
      confirmed: true,
      moveCreationDate: 12,
    },
    bibi,
    peter,
  )
  // an open link holds part of the balance back
  await transactionLinkFactory(
    {
      email: bibi.emailContact.email,
      amount: 100,
      memo: 'Danke für die Suppe!',
      createdAt: new Date(time.getTime() - 86_400_789),
    },
    bibi.id,
  )
  // a link without any booking: no balance to hold back from
  await transactionLinkFactory(
    {
      email: peter.emailContact.email,
      amount: 10,
      memo: 'Danke für den Tee!',
      createdAt: new Date(time.getTime() - 60_000),
    },
    peter.id,
  )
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
  ['drizzle', () => new UserRepository()],
  ...(hasNativeMysql
    ? [['native', () => new NativeUserRepository(new NativeUserQueries(native!))] as const]
    : []),
] as const)('UserRepository, %s', (_, make) => {
  it.each([
    ['with an open link', () => peter],
    ['without links', () => bob],
  ])('answers 0 for a member without bookings, %s', async (_, member) => {
    expect(await make().currentBalance(member().id, time)).toMatchObject({ linkCount: 0 })
    expect((await make().currentBalance(member().id, time)).balance.toString()).toBe('0')
  })

  it('answers the last booking decayed, less the open link, to the cent', async () => {
    const { balance, linkCount } = await make().currentBalance(bibi.id, time)
    expect(balance.toString()).not.toBe('0')
    expect(balance.toString()).toBe(
      (await reference.currentBalance(bibi.id, time)).balance.toString(),
    )
    expect(linkCount).toBe(1)
  })

  it('counts a booking written after the time asked for undecayed, instead of failing', async () => {
    // as when another request books between taking the time and reading
    const booked = (await dbFindLastTransactionBalance(bibi.id))!.balanceDate
    const before = new Date(booked.getTime() - 60_000)
    expect((await make().currentBalance(bibi.id, before)).balance.toString()).toBe(
      (await reference.currentBalance(bibi.id, booked)).balance.toString(),
    )
  })

  it('answers the same inside a drizzle transaction', async () => {
    const outside = await make().currentBalance(bibi.id, time)
    const inside = await drizzleDb().transaction((tx) => make().currentBalance(bibi.id, time, tx))
    expect(inside).toEqual(outside)
  })

  it.each([
    ['without a role row', () => bibi, null],
    ['with a role row', () => peter, 'ADMIN'],
  ])('answers the member %s with their role', async (_, member, role) => {
    const { id, gradidoID } = member()
    expect(await make().roleByGradidoId(gradidoID)).toEqual({ id, role, supportDuty: false })
  })

  it('answers null for a gradido id no member has', async () => {
    expect(await make().roleByGradidoId('6f1c4ad5-4e5b-4c2a-9a0e-3f3c6f6b8e11')).toBeNull()
  })
})
