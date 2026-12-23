// AI-GENERATED — not an architecture reference
import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { eq } from 'drizzle-orm'
import { GradidoUnit, TransactionTypeId, TransactionView } from 'shared'
import { hasNativeMysql, NativeDatabase, NativeTransactionQueries } from 'shared-native'
import { clearDatabase } from '../../migration/clear'
import { User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbUpsertTransactionReaction } from '../queries/transactionReactions'
import { usersTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { createTransaction, transferGradidos } from '../seeds/factory/transaction'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { peterLustig } from '../seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '../seeds/users/raeuber-hotzenplotz'
import { NativeTransactionRepository, TransactionRepository } from './TransactionRepository'

/**
 * Bibi gets a creation, receives "fresh bread" from Peter (with her reaction) and "a warm hat" from Räuber,
 * a member of another community.
 */
const appDB = AppDatabase.getInstance()
const repository = new TransactionRepository()
const day = (n: number): Date => new Date(Date.UTC(2026, 7, n, 12, 0, 0))

let bibi: DbUser
let peter: DbUser
let raeuber: DbUser
let native: NativeDatabase | undefined

const byMemo = (views: TransactionView[], memo: string) => {
  const found = views.find((view) => view.memo === memo)
  if (!found) {
    throw new Error(`no booking "${memo}"`)
  }
  return found
}

beforeAll(async () => {
  await appDB.init()
  await clearDatabase()
  await createCommunity(false)
  bibi = await userFactory(bibiBloxberg)
  peter = await userFactory(peterLustig)
  raeuber = await userFactory(raeuberHotzenplotz)
  for (const member of [bibi, peter, raeuber]) {
    await createTransaction(
      GradidoUnit.fromNumber(1000),
      'creation for August',
      member,
      bibi,
      TransactionTypeId.CREATION,
      day(1),
      day(1),
    )
  }
  await transferGradidos(peter, bibi, new GradidoUnit(10000n), 'fresh bread', day(2))
  await transferGradidos(raeuber, bibi, new GradidoUnit(10000n), 'a warm hat', day(3))
  await drizzleDb().update(usersTable).set({ foreign: true }).where(eq(usersTable.id, raeuber.id))
  const [received] = (await repository.transactionsForViewDesc(bibi.id, 10, 0)).filter(
    (view) => view.memo === 'fresh bread',
  )
  await dbUpsertTransactionReaction(received.id, '👍')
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
  await clearDatabase()
  await appDB.destroy()
})

describe.each([
  ['drizzle', () => repository],
  ...(hasNativeMysql
    ? [
        [
          'native',
          () => new NativeTransactionRepository(new NativeTransactionQueries(native!)),
        ] as const,
      ]
    : []),
] as const)('TransactionRepository, %s', (_, make) => {
  describe('transactionsForViewDesc', () => {
    it('reads a page without failing the schema, newest first', async () => {
      const views = await make().transactionsForViewDesc(bibi.id, 10, 0)
      expect(views.map((view) => view.memo)).toEqual([
        'a warm hat',
        'fresh bread',
        'creation for August',
      ])
    })

    it('names nobody on a creation, and nothing it does not carry', async () => {
      const creation = byMemo(
        await make().transactionsForViewDesc(bibi.id, 10, 0),
        'creation for August',
      )
      expect(creation.linkedUser).toBeNull()
      expect(creation.canReact).toBe(false)
      expect(creation.viaThankYouCard).toBe(false)
      expect(creation.greeting).toBeUndefined()
      expect(creation.picture).toBeUndefined()
      expect(creation.reaction).toBeUndefined()
    })

    it('lets the recipient react to a transfer from a member here, and shows the reaction', async () => {
      const bread = byMemo(await make().transactionsForViewDesc(bibi.id, 10, 0), 'fresh bread')
      expect(bread.canReact).toBe(true)
      expect(bread.reaction).toBe('👍')
      expect(bread.linkedUser?.alias).toBe(peter.alias)
    })

    it('shows the sender the reaction, without letting them react', async () => {
      const bread = byMemo(await make().transactionsForViewDesc(peter.id, 10, 0), 'fresh bread')
      expect(bread.canReact).toBe(false)
      expect(bread.reaction).toBe('👍')
    })

    it('lets nobody react to a transfer from another community', async () => {
      const hat = byMemo(await make().transactionsForViewDesc(bibi.id, 10, 0), 'a warm hat')
      expect(hat.canReact).toBe(false)
    })
  })

  describe('transactionsForViewDescFiltered', () => {
    it('reads only the bookings with that member', async () => {
      const views = await make().transactionsForViewDescFiltered(bibi.id, 10, 0, {
        communityUuid: peter.communityUuid,
        gradidoId: peter.gradidoID,
      })
      expect(views.map((view) => [view.memo, view.reaction, view.canReact])).toEqual([
        ['fresh bread', '👍', true],
      ])
    })
  })

  it('answers what the drizzle one answers', async () => {
    for (const member of [bibi, peter, raeuber]) {
      expect(await make().transactionsForViewDesc(member.id, 10, 0)).toEqual(
        await repository.transactionsForViewDesc(member.id, 10, 0),
      )
    }
  })

  it('pages', async () => {
    const [second] = await make().transactionsForViewDesc(bibi.id, 1, 1)
    expect(second.memo).toBe('fresh bread')
  })
})
