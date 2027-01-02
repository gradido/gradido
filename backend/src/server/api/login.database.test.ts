// AI-GENERATED — not an architecture reference
import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import {
  AppDatabase,
  creationFactory,
  DbUser,
  dbFindLatestEventForAffectedUser,
  dbFindLiteSession,
  EventType,
} from 'database'
import { AppContext, ResourceExhausted } from 'shared'
import { encode } from '@/auth/JWT'
import { liteSessionUsedSince, liteTokenHash } from '@/auth/LiteSession'
import { CONFIG } from '@/config'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'

jest.mock('@/apis/KlicktippController', () => ({
  getKlickTippUser: jest.fn().mockResolvedValue({ status: 'Subscribed' }),
}))

let db: AppDatabase
let server: Server
let origin: string
let bibi: DbUser

const BIBI = { email: 'bibi@bloxberg.de', password: 'Aa12345_' }

function post(path: string, { body, bearer }: { body?: object; bearer?: string }) {
  return fetch(`${origin}/api${path}`, {
    method: 'POST',
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body && JSON.stringify(body),
  })
}

beforeAll(async () => {
  CONFIG.DLT_ACTIVE = false
  CONFIG.HUMHUB_ACTIVE = false
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  await cleanDB()
  bibi = await userFactoryDrizzle(bibiBloxberg)
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('POST /api/login, /api/verify-login and /api/logout', () => {
  it('sign the member in, and answer the same member for the token handed out', async () => {
    const signedIn = await post('/login', { body: BIBI })
    expect(signedIn.status).toBe(200)
    const { liteToken, ...member } = await signedIn.json()
    expect(liteToken).toBeNull()
    expect(member).toMatchObject({
      gradidoID: bibi.gradidoId.toString(),
      firstName: 'Bibi',
      email: 'bibi@bloxberg.de',
      klickTipp: { newsletterState: true },
      gmsPublishLocation: 'GMS_LOCATION_TYPE_APPROXIMATE',
      userLocation: null,
    })
    // nothing of the row beyond the schema
    expect(member).not.toHaveProperty('password')
    expect(member).not.toHaveProperty('emailContact')

    const verified = await post('/verify-login', { bearer: signedIn.headers.get('token') ?? '' })
    expect(verified.status).toBe(200)
    expect(verified.headers.get('token')).toBeTruthy()
    expect(await verified.json()).toEqual(member)
  })

  it('answers the status of the first creation as read, and what it wrote down with the next sign-in', async () => {
    const bob = await userFactoryDrizzle(bobBaumeister)
    const { email } = bob.emailContact
    await creationFactory({
      email: email ?? '',
      amount: 100,
      memo: 'Im Garten der Nachbarin geholfen',
      contributionDate: new Date().toISOString(),
    })
    const signIn = async () =>
      (await post('/login', { body: { email, password: BIBI.password } })).json()

    expect(await signIn()).toMatchObject({
      firstCreationStatus: null,
      firstCreationEligible: false,
    })
    expect(await signIn()).toMatchObject({
      firstCreationStatus: 'HAS_CREATED',
      firstCreationEligible: false,
    })
  })

  it('starts the long-lived sign-in where the device asks for it', async () => {
    const { liteToken } = await (
      await post('/login', { body: { ...BIBI, keepSignedIn: true } })
    ).json()
    const session = await dbFindLiteSession(
      liteTokenHash(liteToken),
      liteSessionUsedSince(new Date()),
    )
    expect(session.success).toBe(true)
    const verified = await post('/verify-login', { bearer: liteToken })
    expect(verified.status).toBe(200)
    expect(verified.headers.get('token')).toBeNull()

    // and it ends with the sign-out, which may come with it
    const signedOut = await post('/logout', { body: { liteToken }, bearer: liteToken })
    expect(signedOut.status).toBe(200)
    expect((await post('/verify-login', { bearer: liteToken })).status).toBe(401)
    expect(await dbFindLatestEventForAffectedUser(EventType.USER_LOGOUT, bibi.id)).toBeTruthy()
  })

  it.each([
    ['a wrong password', { ...BIBI, password: 'wrong' }],
    ['an unknown address', { ...BIBI, email: 'nobody@bloxberg.de' }],
  ])('refuse %s with the same text and no token', async (_, body) => {
    const refused = await post('/login', { body })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('No user with this credentials')
    expect(refused.headers.get('token')).toBeNull()
  })

  it.each([
    ['a known', BIBI],
    ['an unknown', { ...BIBI, email: 'nobody@bloxberg.de' }],
  ])('tell %s address alike that the server is full', async (_, body) => {
    const refusal = new ResourceExhausted('PasswordHashingQueue', 'test', 'Server is full')
    const spies = [
      jest
        .spyOn(AppContext.prototype, 'hashPassword')
        .mockReturnValue({ success: false, error: refusal }),
      jest.spyOn(AppContext.prototype, 'passwordHashingRefusalNow').mockReturnValue(refusal),
    ]
    const refused = await post('/login', { body })
    spies.forEach((spy) => spy.mockRestore())
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('Server is full')
  })

  it('refuse a question without a token, or with one of nobody', async () => {
    expect((await post('/verify-login', {})).status).toBe(401)
    const nobody = encode(bibi.communityUuid)
    expect((await post('/verify-login', { bearer: nobody })).status).toBe(401)
  })
})
