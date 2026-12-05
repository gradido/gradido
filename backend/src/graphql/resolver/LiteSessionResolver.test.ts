// AI-GENERATED — not an architecture reference
import {
  ApolloServerTestClient,
  cleanDB,
  resetToken,
  setToken,
  testEnvironment,
} from '@test/helpers'
import { AppDatabase } from 'database'
import { GraphQLError } from 'graphql'
import { gql } from 'graphql-tag'
import { getLogger as originalGetLogger } from 'log4js'
import { PASSWORD_CONFIRMATION_REQUIRED } from '@/auth/LiteSession'
import { userFactory } from '@/seeds/factory/user'
import {
  login,
  removeUserAvatar,
  sendCoins,
  setUserAvatar,
  updateUserInfos,
} from '@/seeds/graphql/mutations'
import { verifyLogin } from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { peterLustig } from '@/seeds/users/peter-lustig'

// "Angemeldet bleiben" end to end, through the schema and the table: the sign-in is started,
// reaches the harmless part, asks for the password before Gradido moves, and ends with the
// sign-out of its device and with a new password. What the auth checker decides for every case
// is in directive/isAuthorized.test.ts.

jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendEmailTranslated: jest.fn(),
  }
})

const startLiteSession = gql`
  mutation {
    startLiteSession
  }
`
const logout = gql`
  mutation ($liteToken: String) {
    logout(liteToken: $liteToken)
  }
`

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let db: AppDatabase

const PASSWORD = 'Aa12345_'
const REVOKED = [new GraphQLError('403.13 - Client certificate revoked')]
const ASKS_FOR_PASSWORD = [new GraphQLError(PASSWORD_CONFIRMATION_REQUIRED)]

const signIn = async (password = PASSWORD) => {
  resetToken()
  const { errors } = await mutate({
    mutation: login,
    variables: { email: bibiBloxberg.email, password },
  })
  expect(errors).toBeUndefined()
}
const newLiteSession = async (): Promise<string> => {
  const { data, errors } = await mutate({ mutation: startLiteSession })
  expect(errors).toBeUndefined()
  return data.startLiteSession
}
const verifiedWith = async (token: string) => {
  setToken(token)
  return query({ query: verifyLogin })
}

beforeAll(async () => {
  const testEnv = await testEnvironment(originalGetLogger('apollo'))
  mutate = testEnv.mutate
  query = testEnv.query
  db = testEnv.db
  await cleanDB()
  await userFactory(testEnv, bibiBloxberg)
  await userFactory(testEnv, peterLustig)
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

describe('startLiteSession', () => {
  it('hands out the token of a long-lived sign-in after a sign-in with the password', async () => {
    await signIn()
    expect(await newLiteSession()).toMatch(/^lite_/)
  })

  it('reaches the harmless part of the wallet with it', async () => {
    await signIn()
    const { data, errors } = await verifiedWith(await newLiteSession())
    expect(errors).toBeUndefined()
    expect(data.verifyLogin.firstName).toBe(bibiBloxberg.firstName)
  })

  it('asks for the password before Gradido is sent', async () => {
    await signIn()
    setToken(await newLiteSession())
    const { errors } = await mutate({
      mutation: sendCoins,
      variables: {
        recipientCommunityIdentifier: 'home',
        recipientIdentifier: peterLustig.email,
        amount: '10',
        memo: 'Danke für alles, was Du tust',
      },
    })
    expect(errors).toEqual(ASKS_FOR_PASSWORD)
  })

  it('starts no further sign-in on a long-lived one', async () => {
    await signIn()
    setToken(await newLiteSession())
    const { errors } = await mutate({ mutation: startLiteSession })
    expect(errors).toEqual(ASKS_FOR_PASSWORD)
  })

  it('asks for the password before the password is changed on it', async () => {
    await signIn()
    setToken(await newLiteSession())
    const { errors } = await mutate({
      mutation: updateUserInfos,
      variables: { password: PASSWORD, passwordNew: 'Bb12345_' },
    })
    expect(errors).toEqual(ASKS_FOR_PASSWORD)
  })

  // Another face could deceive the member's contacts (Bernd, 05.12.2026). The pictures need not
  // be pictures: the right is asked before the resolver reads them.
  it('asks for the password before a new picture of the member is set', async () => {
    await signIn()
    setToken(await newLiteSession())
    const { errors } = await mutate({
      mutation: setUserAvatar,
      variables: { avatarSmall: 'small', avatarFull: 'full' },
    })
    expect(errors).toEqual(ASKS_FOR_PASSWORD)
  })

  it('asks for the password before the picture is taken away', async () => {
    await signIn()
    setToken(await newLiteSession())
    const { errors } = await mutate({ mutation: removeUserAvatar })
    expect(errors).toEqual(ASKS_FOR_PASSWORD)
  })
})

describe('the end of a long-lived sign-in', () => {
  it('comes with the sign-out of its device, and of no other device', async () => {
    await signIn()
    const phone = await newLiteSession()
    const laptop = await newLiteSession()
    const { errors } = await mutate({ mutation: logout, variables: { liteToken: phone } })
    expect(errors).toBeUndefined()
    expect((await verifiedWith(phone)).errors).toEqual(REVOKED)
    expect((await verifiedWith(laptop)).errors).toBeUndefined()
  })

  it('comes with a sign-out on the long-lived sign-in itself', async () => {
    await signIn()
    const phone = await newLiteSession()
    setToken(phone)
    const { errors } = await mutate({ mutation: logout, variables: { liteToken: phone } })
    expect(errors).toBeUndefined()
    expect((await verifiedWith(phone)).errors).toEqual(REVOKED)
  })

  // last: the password stays changed
  it('comes with a new password, on every device', async () => {
    await signIn()
    const phone = await newLiteSession()
    const laptop = await newLiteSession()
    const { errors } = await mutate({
      mutation: updateUserInfos,
      variables: { password: PASSWORD, passwordNew: 'Bb12345_' },
    })
    expect(errors).toBeUndefined()
    expect((await verifiedWith(phone)).errors).toEqual(REVOKED)
    expect((await verifiedWith(laptop)).errors).toEqual(REVOKED)
  })
})
