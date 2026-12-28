import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { ApolloServerTestClient, cleanDB, resetToken, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import {
  AppDatabase,
  creationFactory,
  DbUser,
  dbStartLiteSession,
  dbUserContactUpdateField,
  dbUserUpdateField,
} from 'database'
import { gql } from 'graphql-tag'
import { AuthErrorType, JwtPayloadSubject } from 'shared'
import { encode, verifyOrRenew } from '@/auth/JWT'
import { liteSessionUsedSince, liteTokenHash, newLiteToken } from '@/auth/LiteSession'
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
  const checkAdmin = authGuard([RIGHTS.SET_USER_ROLE])
  const subjectOf = (token: string): JwtPayloadSubject | null => {
    const verified = verifyOrRenew(token, false)
    return verified.success ? verified.value.subject : null
  }
  const errorTypeOf = async (
    passed: ReturnType<ReturnType<typeof authGuard>>,
  ): Promise<AuthErrorType | undefined> => {
    const result = await passed
    return result.success ? undefined : result.error.type
  }

  it('lets a role through that holds the right, hands the member on and renews the token', async () => {
    const passed = await checkAdmin(encode(peter.gradidoId), true)
    expect(passed.success).toBe(true)
    if (!passed.success) {
      return
    }
    expect(passed.value.member.gradidoId).toEqual(peter.gradidoId)
    expect(subjectOf(passed.value.renewedToken ?? '')).toEqual(peter.gradidoId)
  })

  it('refuses a role without the right as Forbidden', async () => {
    expect(await errorTypeOf(checkAdmin(encode(bibi.gradidoId), true))).toBe(
      AuthErrorType.Forbidden,
    )
  })

  it('refuses a missing token as Unauthorized', async () => {
    expect(await errorTypeOf(checkAdmin(undefined, true))).toBe(AuthErrorType.Unauthorized)
  })

  it('refuses a token that does not verify as Unauthorized', async () => {
    expect(await errorTypeOf(checkAdmin('not-a-token', true))).toBe(AuthErrorType.Unauthorized)
  })

  it('refuses a token of no member as Unauthorized', async () => {
    expect(await errorTypeOf(authGuard([RIGHTS.BALANCE])(encode('dlt-connector'), false))).toBe(
      AuthErrorType.Unauthorized,
    )
  })

  it('asks a lite token for the password where the member holds the right, else refuses it', async () => {
    const token = newLiteToken()
    await dbStartLiteSession(bibi.id, liteTokenHash(token), liteSessionUsedSince(new Date()))
    expect(await errorTypeOf(authGuard([RIGHTS.START_LITE_SESSION])(token, true))).toBe(
      AuthErrorType.PasswordConfirmationRequired,
    )
    expect(await errorTypeOf(checkAdmin(token, true))).toBe(AuthErrorType.Forbidden)
    expect((await authGuard([RIGHTS.BALANCE])(token, false)).success).toBe(true)
  })

  it('refuses a lite token without a session as Unauthorized', async () => {
    expect(await errorTypeOf(authGuard([RIGHTS.BALANCE])(newLiteToken(), false))).toBe(
      AuthErrorType.Unauthorized,
    )
  })

  it('renews no token where the caller says so', async () => {
    const passed = await authGuard([RIGHTS.BALANCE])(encode(bibi.gradidoId), false)
    expect(passed.success).toBe(true)
    if (!passed.success) {
      return
    }
    expect(passed.value.member.gradidoId).toEqual(bibi.gradidoId)
    expect(passed.value.renewedToken).toBeUndefined()
  })

  it('refuses a project account a right that creates as Forbidden, and lets a member through', async () => {
    const checkOpenCreations = authGuard([RIGHTS.OPEN_CREATIONS])
    expect((await checkOpenCreations(encode(bibi.gradidoId), false)).success).toBe(true)
    await dbUserUpdateField(bibi.id, 'creationAllowed', false)
    try {
      expect(await errorTypeOf(checkOpenCreations(encode(bibi.gradidoId), false))).toBe(
        AuthErrorType.Forbidden,
      )
      // a right that creates nothing stays
      expect((await authGuard([RIGHTS.BALANCE])(encode(bibi.gradidoId), false)).success).toBe(true)
    } finally {
      await dbUserUpdateField(bibi.id, 'creationAllowed', true)
    }
  })

  it('refuses a right of RESTRICTED_WHILE_UNCONFIRMED as Forbidden once the address is overdue', async () => {
    const check = authGuard([RESTRICTED_WHILE_UNCONFIRMED[0]])
    const token = encode(bibi.gradidoId)
    expect((await check(token, false)).success).toBe(true)
    await dbUserContactUpdateField(bibi.emailId ?? 0, 'emailChecked', false)
    try {
      // within the grace period: it stays
      await dbUserUpdateField(bibi.id, 'createdAt', new Date())
      expect((await check(token, false)).success).toBe(true)
      await dbUserUpdateField(bibi.id, 'createdAt', new Date(Date.now() - 48 * 3600 * 1000))
      expect(await errorTypeOf(check(token, false))).toBe(AuthErrorType.Forbidden)
      // a right not on the list stays
      expect((await authGuard([RIGHTS.BALANCE])(token, false)).success).toBe(true)
    } finally {
      await dbUserContactUpdateField(bibi.emailId ?? 0, 'emailChecked', true)
      await dbUserUpdateField(bibi.id, 'createdAt', bibi.createdAt)
    }
  })

  it('refuses at definition a right that does not exist', () => {
    expect(() => authGuard(['NO_SUCH_RIGHT'])).toThrow('authGuard knows no right NO_SUCH_RIGHT')
  })
})
