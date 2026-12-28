// AI-GENERATED — not an architecture reference
import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { AppDatabase, DbUser, dbSelectThankYouCardSettings } from 'database'
import { encode } from '@/auth/JWT'
import { CONFIG } from '@/config'
import { deriveKeyedPinKey } from '@/password/PinEncryptor'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'

CONFIG.DLT_ACTIVE = false

let db: AppDatabase
let server: Server
let origin: string
let bibi: DbUser

function save(body: object) {
  return fetch(`${origin}/api/thank-you-card/settings`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${encode(bibi.gradidoId)}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })
}

async function stored() {
  const settings = await dbSelectThankYouCardSettings(bibi.id)
  return settings.success ? settings.value : null
}

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

// each test with a bibi of her own, card payment off
beforeEach(async () => {
  await cleanDB()
  bibi = await userFactoryDrizzle(bibiBloxberg)
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('POST /api/thank-you-card/settings', () => {
  it('switches card payment on with a PIN, with the first limits', async () => {
    const answer = await save({ pin: '135792' })
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ maxPerPayment: '50', maxPerDay: '100' })
    const settings = await stored()
    expect(settings?.pin).toBe(deriveKeyedPinKey(settings?.pinSalt ?? '', '135792'))
  })

  it('switches it on with the limits given along', async () => {
    const answer = await save({ pin: '135792', maxPerPayment: '20.5', maxPerDay: '80' })
    expect(await answer.json()).toEqual({ maxPerPayment: '20.5', maxPerDay: '80' })
  })

  it('leaves the limits saved before alone where only a PIN comes', async () => {
    await save({ pin: '135792', maxPerPayment: '20', maxPerDay: '80' })
    const before = await stored()
    const answer = await save({ pin: '246813' })
    expect(await answer.json()).toEqual({ maxPerPayment: '20', maxPerDay: '80' })
    const settings = await stored()
    expect(settings?.pinSalt).not.toBe(before?.pinSalt)
    expect(settings?.pin).toBe(deriveKeyedPinKey(settings?.pinSalt ?? '', '246813'))
  })

  it('changes one limit and leaves the PIN and the other alone', async () => {
    await save({ pin: '135792' })
    const before = await stored()
    const answer = await save({ maxPerDay: '300' })
    expect(await answer.json()).toEqual({ maxPerPayment: '50', maxPerDay: '300' })
    expect((await stored())?.pin).toBe(before?.pin)
  })

  it('refuses limits alone while card payment is off', async () => {
    const answer = await save({ maxPerDay: '300' })
    expect(answer.status).toBe(400)
    expect(await answer.text()).toBe('Card payment is not switched on')
    expect(await stored()).toBeNull()
  })

  it('refuses a PIN of one digit six times, and keeps nothing', async () => {
    const answer = await save({ pin: '111111' })
    expect(answer.status).toBe(400)
    expect(await answer.text()).toBe('Invalid thank you card pin')
    expect(await stored()).toBeNull()
  })
})
