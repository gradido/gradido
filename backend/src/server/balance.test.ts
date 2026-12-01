import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { AppDatabase, creationFactory, DbUser } from 'database'
import { gql } from 'graphql-tag'
import { encode } from '@/auth/JWT'
import { CONFIG } from '@/config'
import { creations } from '@/seeds/creation/index'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { createTransactionLink, login } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

CONFIG.DLT_ACTIVE = false

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase
let server: Server
let bibi: DbUser
let peter: DbUser
let url: string

const balanceQuery = gql`
  query {
    balance {
      balance
    }
  }
`

const ask = (authorization?: string) =>
  fetch(url, { headers: authorization ? { authorization } : {} })

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  ;({ mutate, query, db } = testEnv)
  server = await listenOnFreePort(testEnv.app)
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/balance`
  await cleanDB()
  peter = await userFactoryDrizzle(peterLustig)
  bibi = await userFactoryDrizzle(bibiBloxberg)
  await creationFactory(creations.find((c) => c.email === 'bibi@bloxberg.de')!)
  // an open link holds part of her balance back, as the GraphQL figure counts it
  await mutate({ mutation: login, variables: { email: 'bibi@bloxberg.de', password: 'Aa12345_' } })
  const link = await mutate({
    mutation: createTransactionLink,
    variables: { amount: '100', memo: 'Danke für die Suppe!' },
  })
  expect(link.errors).toBeUndefined()
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe(`GET /api/balance`, () => {
  it('answers the balance of the GraphQL query, without a new token', async () => {
    const graphql = await query({ query: balanceQuery })
    expect(graphql.errors).toBeUndefined()
    const answer = await ask(`Bearer ${encode(bibi.gradidoId)}`)
    expect(answer.status).toBe(200)
    expect(answer.headers.get('token')).toBeNull()
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(await answer.json()).toEqual({ balance: graphql.data.balance.balance })
  })

  it('answers 0 for a member without bookings', async () => {
    const answer = await ask(`Bearer ${encode(peter.gradidoId)}`)
    expect(await answer.json()).toEqual({ balance: '0' })
  })

  it.each([
    ['no token', undefined],
    ['a token that does not verify', 'Bearer not-a-token'],
    ['the dlt-connector', `Bearer ${encode('dlt-connector')}`],
  ])('refuses %s with 401', async (_, authorization) => {
    resetToken()
    expect((await ask(authorization)).status).toBe(401)
  })
})
