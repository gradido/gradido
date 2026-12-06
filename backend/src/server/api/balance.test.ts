import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { AppDatabase, creationFactory, DbUser } from 'database'
import { gql } from 'graphql-tag'
import { decode, encode } from '@/auth/JWT'
import { RESTRICTED_WHILE_UNCONFIRMED } from '@/auth/RESTRICTED_WHILE_UNCONFIRMED'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { creations } from '@/seeds/creation/index'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { createTransactionLink, login } from '@/seeds/graphql/mutations'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { authGuard } from './authGuard'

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

describe('authGuard', () => {
  const checkAdmin = authGuard([RIGHTS.SET_USER_ROLE], true)

  it('lets a role through that holds the right, hands the member on and renews the token', async () => {
    const passed = await checkAdmin(encode(peter.gradidoId))
    expect(passed?.member.gradidoId).toBe(peter.gradidoId)
    expect(decode(passed?.token ?? '')).toBe(peter.gradidoId)
  })

  it('refuses a role without the right', async () => {
    expect(await checkAdmin(encode(bibi.gradidoId))).toBeNull()
  })

  it('renews no token where the route says so', async () => {
    const passed = await authGuard([RIGHTS.BALANCE], false)(encode(bibi.gradidoId))
    expect(passed?.member.gradidoId).toBe(bibi.gradidoId)
    expect(passed?.token).toBeUndefined()
  })

  it('refuses at definition a right it cannot check the restrictions of', () => {
    expect(() => authGuard([RESTRICTED_WHILE_UNCONFIRMED[0]], true)).toThrow(
      'authGuard does not check the restrictions of',
    )
  })

  it('refuses at definition a right that does not exist', () => {
    expect(() => authGuard(['NO_SUCH_RIGHT'], true)).toThrow(
      'authGuard knows no right NO_SUCH_RIGHT',
    )
  })
})
