// AI-GENERATED — not an architecture reference
import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import {
  AppDatabase,
  DbUser,
  dbFindLiteSession,
  dbFindUserWithContactById,
  dbStartLiteSession,
} from 'database'
import { AppContext, ResourceExhausted } from 'shared'
import { encode } from '@/auth/JWT'
import { liteSessionUsedSince, liteTokenHash, newLiteToken } from '@/auth/LiteSession'
import { CONFIG } from '@/config'
import { verifyPassword } from '@/password/PasswordEncryptor'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'

CONFIG.DLT_ACTIVE = false

let db: AppDatabase
let server: Server
let origin: string
let bibi: DbUser

const NEW = { password: 'Aa12345_', passwordNew: 'Neues_Wort1', keepSignedIn: false }

function change(body: object, bearer = encode(bibi.gradidoId)) {
  return fetch(`${origin}/api/password`, {
    method: 'POST',
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// a long-lived sign-in of bibi's, as a device that kept her signed in holds it
async function keptSignIn() {
  const token = newLiteToken()
  await dbStartLiteSession(bibi.id, liteTokenHash(token), liteSessionUsedSince(new Date()))
  return token
}

const isSignIn = async (token: string) =>
  (await dbFindLiteSession(liteTokenHash(token), liteSessionUsedSince(new Date()))).success

async function holds(password: string) {
  const user = await dbFindUserWithContactById(bibi.id)
  return user !== null && verifyPassword(user, password)
}

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

// each test with a bibi of its own, signed in with the seed's password
beforeEach(async () => {
  await cleanDB()
  bibi = await userFactoryDrizzle(bibiBloxberg)
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('POST /api/password', () => {
  it('sets the new password, ends every long-lived sign-in and renews the token', async () => {
    const other = await keptSignIn()
    const answer = await change(NEW)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ liteToken: null })
    expect(answer.headers.get('token')).toBeTruthy()
    expect(await holds('Neues_Wort1')).toBe(true)
    expect(await isSignIn(other)).toBe(false)
  })

  it('keeps the device signed in anew where it was asked to', async () => {
    const other = await keptSignIn()
    const answer = await change({ ...NEW, keepSignedIn: true })
    const { liteToken } = await answer.json()
    expect(await isSignIn(liteToken)).toBe(true)
    expect(await isSignIn(other)).toBe(false)
  })

  it('refuses it with the text where the password in force is wrong, and changes nothing', async () => {
    const other = await keptSignIn()
    const refused = await change({ ...NEW, password: 'Falsch_1' })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('Old password is invalid')
    expect(await holds('Aa12345_')).toBe(true)
    expect(await isSignIn(other)).toBe(true)
  })

  it('tells that the server is full, and changes nothing', async () => {
    const spy = jest.spyOn(AppContext.prototype, 'hashPassword').mockReturnValue({
      success: false,
      error: new ResourceExhausted('PasswordHashingQueue', 'test', 'Server is full'),
    })
    const refused = await change(NEW)
    spy.mockRestore()
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('Server is full')
    expect(await holds('Aa12345_')).toBe(true)
  })

  it("asks for the password on the device's long-lived sign-in", async () => {
    const refused = await change(NEW, await keptSignIn())
    expect(refused.status).toBe(403)
    expect(await refused.text()).toBe('403.14 - Password confirmation required')
    expect(await holds('Aa12345_')).toBe(true)
  })
})
