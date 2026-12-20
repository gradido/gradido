// AI-GENERATED — not an architecture reference
import { ApolloServerTestClient, cleanDB, testEnvironment } from '@test/helpers'
import {
  AppDatabase,
  createTransaction,
  dbEnsureDirectChatConversation,
  dbInsertChatMessage,
  TransactionTypeId,
  transferGradidos,
  User,
} from 'database'
import { gql } from 'graphql-tag'
import { GradidoUnit, Uuid } from 'shared'
import { CONFIG } from '@/config'
import { userFactory } from '@/seeds/factory/user'
import { login, sendChatMessage, sendCoins } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

/**
 * The unanswered thank-yous through the whole server and against a database: Peter thanks Bibi, and
 * a thank-you is gone once she wrote him a message. The single rules are held in
 * database/src/queries/transactions.unansweredThanks.test.ts.
 */
CONFIG.DLT_ACTIVE = false

const BIBI = 'bibi@bloxberg.de'
const PETER = 'peter@lustig.de'

const hoursAgo = (n: number): Date => new Date(Date.now() - n * 60 * 60 * 1000)

const thanksArrivals = gql`
  query {
    thanksArrivals {
      id
      amount
      memo
      linkId
      linkedUser {
        communityUuid
        gradidoID
        alias
        avatarColorIndex
        avatarUpdatedAt
      }
      greeting {
        motif
      }
      picture {
        motif
      }
    }
  }
`

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let bibi: User
let peter: User

const loginAs = (email: string) =>
  mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })

const arrivalsOf = async (email: string) => {
  await loginAs(email)
  const result = await query({ query: thanksArrivals })
  expect(result.errors).toBeUndefined()
  return result.data.thanksArrivals
}
const memosOf = async (email: string) =>
  (await arrivalsOf(email)).map(({ memo }: { memo: string }) => memo)

const pairOf = (member: User) => ({
  communityUuid: member.communityUuid,
  gradidoId: member.gradidoID,
})

/** A message straight into the chat's tables, at the fixture's time. */
const writeTo = async (from: User, to: User, at: Date) => {
  const conversation = await dbEnsureDirectChatConversation(pairOf(from), pairOf(to))
  const filed = await dbInsertChatMessage({
    messageUuid: Uuid.v4(),
    conversationId: conversation.id,
    senderCommunityUuid: from.communityUuid,
    senderGradidoId: from.gradidoID,
    subject: null,
    body: `written ${at.toISOString()}`,
    notify: 'none',
    deliveryState: 'delivered',
    createdAt: at,
  })
  expect(filed.success).toBe(true)
}

beforeAll(async () => {
  const testEnv = await testEnvironment()
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
  bibi = await userFactory(testEnv, bibiBloxberg)
  peter = await userFactory(testEnv, peterLustig)
  // ⚠️ In date order: a seeded booking takes its balance from the member's last one and computes
  // the decay between the two dates, which does not run backwards. A creation first, booked with
  // nobody: Peter sends more than he receives.
  await createTransaction(
    GradidoUnit.fromNumber(1000),
    'to send from',
    peter,
    bibi,
    TransactionTypeId.CREATION,
    hoursAgo(240),
    hoursAgo(240),
  )
  await transferGradidos(peter, bibi, new GradidoUnit(10000n), 'older than a week', hoursAgo(169))
  await transferGradidos(peter, bibi, new GradidoUnit(10000n), 'bread', hoursAgo(6))
  await transferGradidos(peter, bibi, new GradidoUnit(10000n), 'jam', hoursAgo(2))
})

afterAll(async () => {
  for (const table of ['chat_messages', 'chat_conversation_members', 'chat_conversations']) {
    await db.getDataSource().query(`DELETE FROM \`${table}\``)
  }
  await cleanDB()
  await db.destroy()
})

describe('thanksArrivals', () => {
  it('answers the thank-yous of the last seven days, newest first, with their giver', async () => {
    const arrivals = await arrivalsOf(BIBI)
    expect(arrivals.map(({ memo }: { memo: string }) => memo)).toEqual(['jam', 'bread'])
    expect(arrivals[0]).toMatchObject({
      amount: '1',
      linkId: null,
      linkedUser: { gradidoID: peter.gradidoID.toString(), alias: peter.alias },
      greeting: null,
      picture: null,
    })
    expect(await arrivalsOf(PETER)).toEqual([])
  })

  it('leaves out what she answered with a message to him, and nothing that came after it', async () => {
    await writeTo(peter, bibi, hoursAgo(1))
    expect(await memosOf(BIBI)).toEqual(['jam', 'bread'])

    await writeTo(bibi, peter, hoursAgo(4))
    expect(await memosOf(BIBI)).toEqual(['jam'])
  })

  it('takes the ways a member really answers, at the time they run', async () => {
    await loginAs(PETER)
    const sent = await mutate({
      mutation: sendCoins,
      variables: {
        recipientCommunityIdentifier: bibi.communityUuid,
        recipientIdentifier: BIBI,
        amount: '5',
        memo: 'for the tea',
      },
    })
    expect(sent.errors).toBeUndefined()
    expect(await memosOf(BIBI)).toEqual(['for the tea', 'jam'])

    const message = await mutate({
      mutation: sendChatMessage,
      variables: {
        ref: { communityUuid: peter.communityUuid, gradidoID: peter.gradidoID },
        body: 'Danke, Peter!',
        notify: 'NONE',
      },
    })
    expect(message.errors).toBeUndefined()
    expect(await memosOf(BIBI)).toEqual([])
  })
})
