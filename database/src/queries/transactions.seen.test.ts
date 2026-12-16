// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit, Uuid } from 'shared'
import { clearDatabase } from '../../migration/clear'
import { User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { TransactionTypeId } from '../enum'
import { transactionsTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { createTransaction, foreignReceive, transferGradidos } from '../seeds/factory/transaction'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { peterLustig } from '../seeds/users/peter-lustig'
import {
  dbMarkReceivedTransferSeen,
  dbMarkReceivedTransfersSeen,
  dbSelectUnreadReceivedTransfers,
} from './transactions'

const appDB = AppDatabase.getInstance()
let db: MySql2Database

const day = (n: number): Date => new Date(Date.UTC(2026, 7, n, 12, 0, 0))
const SARAH = {
  communityUuid: Uuid.parse('99999999-9999-4999-8999-999999999999'),
  gradidoId: Uuid.parse('dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
}

let bibi: DbUser
let peter: DbUser
// Peter sends to Bibi twice, Bibi to Peter once: [SEND row, RECEIVE row] each.
let first: { send: number; receive: number }
let second: { send: number; receive: number }
let back: { send: number; receive: number }
let fromSarah: number

const peterPair = () => ({ communityUuid: peter.communityUuid, gradidoId: peter.gradidoID })
const seen = async (transactionId: number) =>
  (
    await db
      .select({ seen: transactionsTable.seen })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
  )[0].seen
const markSeen = (transactionId: number) =>
  db.update(transactionsTable).set({ seen: true }).where(eq(transactionsTable.id, transactionId))
const unseeAll = () => db.update(transactionsTable).set({ seen: false })

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await clearDatabase()
  await createCommunity(false)
  bibi = await userFactory(bibiBloxberg)
  peter = await userFactory(peterLustig)
  const transfer = async (from: DbUser, to: DbUser, memo: string, at: Date) => {
    const [send, receive] = await transferGradidos(from, to, new GradidoUnit(10000n), memo, at)
    return { send: send.id, receive: receive.id }
  }
  // Dates only go forward: a booking takes its balance from the member's last one.
  // Peter sends more than he ever receives here.
  await createTransaction(
    GradidoUnit.fromNumber(1000),
    'to send from',
    peter,
    bibi,
    TransactionTypeId.CREATION,
    day(0),
    day(0),
  )
  fromSarah = (
    await foreignReceive(
      bibi,
      { communityUuid: SARAH.communityUuid, gradidoID: SARAH.gradidoId, name: 'Sarah' },
      day(1),
    )
  ).id
  first = await transfer(peter, bibi, 'for the bread', day(2))
  second = await transfer(peter, bibi, 'for the jam', day(3))
  back = await transfer(bibi, peter, 'and back', day(4))
})

afterAll(async () => {
  await clearDatabase()
  await appDB.destroy()
})

// First in the file, before any test resets the column: the seeds write these bookings through
// TypeORM without setting `seen`, so only the default can have set it.
describe('the column seen', () => {
  it('starts every new booking unseen', async () => {
    expect(await seen(first.receive)).toBe(false)
    expect(await seen(fromSarah)).toBe(false)
  })
})

describe('dbSelectUnreadReceivedTransfers', () => {
  afterEach(async () => {
    await unseeAll()
  })

  it('counts what she received and has not seen, per person who sent it', async () => {
    const unread = await dbSelectUnreadReceivedTransfers(bibi.id)
    expect(unread).toHaveLength(2)
    expect(unread).toEqual(
      expect.arrayContaining([
        { sender: peterPair(), count: 2, latestId: second.receive },
        { sender: SARAH, count: 1, latestId: fromSarah },
      ]),
    )
  })

  // Her own SEND is nothing she received; his RECEIVE is his.
  it('takes her RECEIVE bookings only', async () => {
    const unread = await dbSelectUnreadReceivedTransfers(peter.id)
    expect(unread).toEqual([
      {
        sender: { communityUuid: bibi.communityUuid, gradidoId: bibi.gradidoID },
        count: 1,
        latestId: back.receive,
      },
    ])
  })

  // A pair parsed from capitals is the same binary uuid: the caller relies on it.
  it('counts one sender once, however the bookings spell their pair', async () => {
    const shout = (spelling: Uuid) =>
      db
        .update(transactionsTable)
        .set({ linkedUserCommunityUuid: spelling })
        .where(eq(transactionsTable.id, first.receive))
    await shout(Uuid.parse(peter.communityUuid.toString().toUpperCase()))
    try {
      const unread = await dbSelectUnreadReceivedTransfers(bibi.id)
      expect(unread).toHaveLength(2)
      expect(unread.find((entry) => entry.sender.gradidoId.equals(peter.gradidoID))).toMatchObject({
        count: 2,
        latestId: second.receive,
      })
    } finally {
      await shout(peter.communityUuid)
    }
  })

  it('leaves out what was seen', async () => {
    await markSeen(second.receive)
    expect(await dbSelectUnreadReceivedTransfers(bibi.id)).toEqual(
      expect.arrayContaining([{ sender: peterPair(), count: 1, latestId: first.receive }]),
    )
  })

  it('answers nothing for somebody who received nothing', async () => {
    expect(await dbSelectUnreadReceivedTransfers(4_000_000)).toEqual([])
  })
})

describe('dbMarkReceivedTransfersSeen', () => {
  afterEach(async () => {
    await unseeAll()
  })

  it('marks what she received from him up to the id, and says how many', async () => {
    expect(await dbMarkReceivedTransfersSeen(bibi.id, peterPair(), first.receive)).toBe(1)
    expect(await seen(first.receive)).toBe(true)
    expect(await seen(second.receive)).toBe(false)
    // Seen before is no failure, and nothing new.
    expect(await dbMarkReceivedTransfersSeen(bibi.id, peterPair(), first.receive)).toBe(0)
  })

  // A booking of another kind or of another person is not touched, whatever id is handed.
  it('marks her RECEIVE bookings from him only', async () => {
    expect(await dbMarkReceivedTransfersSeen(bibi.id, peterPair(), back.receive)).toBe(2)
    expect(await seen(back.send)).toBe(false)
    expect(await seen(back.receive)).toBe(false)
    expect(await seen(fromSarah)).toBe(false)
  })

  it('takes the person named in capitals, as the column compares', async () => {
    const shouting = {
      communityUuid: Uuid.parse(peter.communityUuid.toString().toUpperCase()),
      gradidoId: Uuid.parse(peter.gradidoID.toString().toUpperCase()),
    }
    expect(await dbMarkReceivedTransfersSeen(bibi.id, shouting, second.receive)).toBe(2)
  })

  it('takes a person of another community', async () => {
    expect(await dbMarkReceivedTransfersSeen(bibi.id, SARAH, fromSarah)).toBe(1)
    expect(await seen(fromSarah)).toBe(true)
  })
})

describe('dbMarkReceivedTransferSeen', () => {
  afterEach(async () => {
    await unseeAll()
  })

  it('marks the one transfer she received, and no older one of the same person', async () => {
    expect(await dbMarkReceivedTransferSeen(bibi.id, second.receive)).toBe(true)
    expect(await seen(second.receive)).toBe(true)
    expect(await seen(first.receive)).toBe(false)
    // Seen before stays seen, and is no failure.
    expect(await dbMarkReceivedTransferSeen(bibi.id, second.receive)).toBe(true)
  })

  it('refuses her SEND, his booking and an id without one', async () => {
    expect(await dbMarkReceivedTransferSeen(bibi.id, back.send)).toBe(false)
    expect(await dbMarkReceivedTransferSeen(bibi.id, back.receive)).toBe(false)
    expect(await dbMarkReceivedTransferSeen(bibi.id, 4_000_000_000)).toBe(false)
    expect(await seen(back.send)).toBe(false)
    expect(await seen(back.receive)).toBe(false)
  })
})
