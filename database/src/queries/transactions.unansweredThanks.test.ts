// AI-GENERATED — not an architecture reference
// All of the runner's functions from here: a file that imports from bun:test gets none as globals.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { GradidoUnit, Uuid } from 'shared'
import { clearDatabase } from '../../migration/clear'
import { User as DbUser } from '..'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { TransactionTypeId } from '../enum'
import {
  chatConversationMembersTable,
  chatConversationsTable,
  chatMessagesTable,
  transactionsTable,
  usersTable,
} from '../schemas'
import { createCommunity } from '../seeds/community'
import { createTransaction, transferGradidos } from '../seeds/factory/transaction'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { peterLustig } from '../seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '../seeds/users/raeuber-hotzenplotz'
import { dbEnsureDirectChatConversation } from './chatConversations'
import { dbInsertChatMessage } from './chatMessages'
import { dbDeleteTransactionReaction, dbUpsertTransactionReaction } from './transactionReactions'
import { dbSelectUnansweredThanks } from './transactions'

/**
 * Bibi receives from Peter (days 2 and 4), from Räuber (day 3) and from Bob (day 6), and sends
 * Peter something back on day 3, between his two. Bob redeems a link of hers on day 7.
 */
const appDB = AppDatabase.getInstance()

const day = (n: number, ms = 0): Date => new Date(Date.UTC(2026, 7, n, 12, 0, 0, ms))

let bibi: DbUser
let peter: DbUser
let raeuber: DbUser
let bob: DbUser

const pairOf = (user: DbUser) => ({ communityUuid: user.communityUuid, gradidoId: user.gradidoID })
const unansweredOf = (user: DbUser, since = day(1), limit = 10) =>
  dbSelectUnansweredThanks({ id: user.id, ...pairOf(user) }, since, limit)
const memosOf = async (user: DbUser, since = day(1), limit = 10) =>
  (await unansweredOf(user, since, limit)).map((thanks) => thanks.memo)

beforeAll(async () => {
  await appDB.init()
  await clearDatabase()
  await createCommunity(false)
  bibi = await userFactory(bibiBloxberg)
  peter = await userFactory(peterLustig)
  raeuber = await userFactory(raeuberHotzenplotz)
  bob = await userFactory(bobBaumeister)
  // Dates only go forward: a booking takes its balance from the member's last one.
  for (const giver of [peter, raeuber, bob]) {
    await createTransaction(
      GradidoUnit.fromNumber(1000),
      'to send from',
      giver,
      bibi,
      TransactionTypeId.CREATION,
      day(0),
      day(0),
    )
  }
  const amount = new GradidoUnit(10000n)
  await transferGradidos(peter, bibi, amount, 'bread', day(2))
  await transferGradidos(raeuber, bibi, amount, 'hat', day(3))
  await transferGradidos(bibi, peter, new GradidoUnit(2500n), 'and back', day(3, 1))
  await transferGradidos(peter, bibi, amount, 'jam', day(4))
  await transferGradidos(bob, bibi, amount, 'cake', day(6))
  const redeemed = await transferGradidos(bibi, bob, new GradidoUnit(2500n), 'her link', day(7))
  await drizzleDb()
    .update(transactionsTable)
    .set({ transactionLinkId: 4711 })
    .where(
      inArray(
        transactionsTable.id,
        redeemed.map((row) => row.id),
      ),
    )
})

afterAll(async () => {
  await clearDatabase()
  await appDB.destroy()
})

describe('dbSelectUnansweredThanks', () => {
  // "bread" was answered with what she sent Peter after it, "jam" came later; Bob's link was
  // redeemed after "cake" and is no answer to it.
  it('answers what she sent nothing back for, newest first', async () => {
    expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
  })

  it('names the giver', async () => {
    const [cake] = await unansweredOf(bibi, day(1), 1)
    expect(cake.linkedUserId).toBe(bob.id)
    expect(cake.giver.gradidoId.equals(bob.gradidoID)).toBe(true)
    expect(cake.giver.alias).toBe(bob.alias)
  })

  // Räuber has a creation and a sending; Peter sent "jam" after he received "and back".
  it('answers nothing to whoever received nothing, or answered it all', async () => {
    expect(await memosOf(raeuber)).toEqual([])
    expect(await memosOf(peter)).toEqual([])
  })

  it('takes `since` in, and nothing before it', async () => {
    expect(await memosOf(bibi, day(4))).toEqual(['cake', 'jam'])
    expect(await memosOf(bibi, day(4, 1))).toEqual(['cake'])
  })

  it('answers the newest up to the limit', async () => {
    expect(await memosOf(bibi, day(1), 2)).toEqual(['cake', 'jam'])
  })

  it('leaves out one with a reaction, until it is taken back', async () => {
    const [cake] = await unansweredOf(bibi, day(1), 1)
    await dbUpsertTransactionReaction(cake.id, '👍')
    expect(await memosOf(bibi)).toEqual(['jam', 'hat'])
    await dbDeleteTransactionReaction(cake.id)
    expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
  })

  it('leaves out a giver of another community', async () => {
    const setForeign = (foreign: boolean) =>
      drizzleDb().update(usersTable).set({ foreign }).where(eq(usersTable.id, raeuber.id))
    await setForeign(true)
    expect(await memosOf(bibi)).toEqual(['cake', 'jam'])
    await setForeign(false)
  })

  describe('with messages', () => {
    const write = async (conversationId: number, from: DbUser, at: Date) => {
      const stored = await dbInsertChatMessage({
        messageUuid: Uuid.v4(),
        conversationId,
        senderCommunityUuid: from.communityUuid,
        senderGradidoId: from.gradidoID,
        subject: null,
        body: 'a message',
        notify: 'none',
        deliveryState: 'delivered',
        createdAt: at,
      })
      if (!stored.success) {
        throw new Error('fixture: the message was not filed')
      }
      return stored.value.id
    }
    const writeTo = async (from: DbUser, to: DbUser, at: Date) =>
      write((await dbEnsureDirectChatConversation(pairOf(from), pairOf(to))).id, from, at)

    afterEach(async () => {
      await drizzleDb().delete(chatMessagesTable)
      await drizzleDb().delete(chatConversationMembersTable)
      await drizzleDb().delete(chatConversationsTable)
    })

    it('leaves out what she wrote to the giver after, not what came at that moment or later', async () => {
      await writeTo(bibi, bob, day(6))
      expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
      await writeTo(bibi, bob, day(6, 1))
      expect(await memosOf(bibi)).toEqual(['jam', 'hat'])
      await writeTo(bibi, peter, day(3))
      expect(await memosOf(bibi)).toEqual(['jam', 'hat'])
    })

    it('takes neither a message of the giver nor one between others as her answer', async () => {
      await writeTo(bob, bibi, day(8))
      await writeTo(peter, bob, day(8))
      expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
    })

    it('finds her message behind later ones of the giver', async () => {
      await writeTo(bibi, bob, day(7))
      await writeTo(bob, bibi, day(8))
      expect(await memosOf(bibi)).toEqual(['jam', 'hat'])
    })

    it('counts no message marked deleted', async () => {
      const id = await writeTo(bibi, bob, day(7))
      await drizzleDb()
        .update(chatMessagesTable)
        .set({ deletedAt: day(8) })
        .where(eq(chatMessagesTable.id, id))
      expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
    })

    it('takes no message in a group with the giver, and lists a thank-you once for it', async () => {
      const conversationUuid = Uuid.v4()
      await drizzleDb().insert(chatConversationsTable).values({
        conversationUuid,
        kind: 'group',
        homeCommunityUuid: bibi.communityUuid,
        title: 'Choir',
        createdByCommunityUuid: bibi.communityUuid,
        createdByGradidoId: bibi.gradidoID,
      })
      const [group] = await drizzleDb()
        .select()
        .from(chatConversationsTable)
        .where(eq(chatConversationsTable.conversationUuid, conversationUuid))
      await drizzleDb()
        .insert(chatConversationMembersTable)
        .values([bibi, bob].map((user) => ({ conversationId: group.id, ...pairOf(user) })))
      await write(group.id, bibi, day(8))
      expect(await memosOf(bibi)).toEqual(['cake', 'jam', 'hat'])
    })

    // The limit counts what is unanswered: an answered one takes no place from an older one.
    it('fills the limit with older ones where the newest are answered', async () => {
      await writeTo(bibi, bob, day(7))
      expect(await memosOf(bibi, day(1), 2)).toEqual(['jam', 'hat'])
    })
  })
})
