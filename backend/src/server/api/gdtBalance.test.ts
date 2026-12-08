import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { AppDatabase, DbUser, dbFindOldestUserContact } from 'database'
import { apiPost } from '@/apis/HttpRequest'
import { encode } from '@/auth/JWT'
import { CONFIG } from '@/config'
import { userFactoryDrizzle } from '@/seeds/factory/user'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'

jest.mock('@/apis/HttpRequest', () => ({ apiPost: jest.fn(), apiGet: jest.fn() }))
const mockApiPost = apiPost as jest.MockedFunction<typeof apiPost>
jest.mock('database', () => {
  const actual = jest.requireActual('database')
  return { ...actual, dbFindOldestUserContact: jest.fn(actual.dbFindOldestUserContact) }
})
const mockDbFindOldestUserContact = dbFindOldestUserContact as jest.MockedFunction<
  typeof dbFindOldestUserContact
>

let db: AppDatabase
let server: Server
let bibi: DbUser
let url: string

const ask = (authorization?: string) =>
  fetch(url, { headers: authorization ? { authorization } : {} })

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/gdt-balance`
  await cleanDB()
  bibi = await userFactoryDrizzle(bibiBloxberg)
})

afterAll(async () => {
  CONFIG.GDT_ACTIVE = false
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

beforeEach(() => {
  mockApiPost.mockReset()
})

describe('GET /api/gdt-balance', () => {
  it('answers no amount where GDT is off, without asking the GDT server', async () => {
    CONFIG.GDT_ACTIVE = false
    const answer = await ask(`Bearer ${encode(bibi.gradidoId)}`)
    expect(answer.status).toBe(200)
    expect(answer.headers.get('token')).toBeNull()
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(await answer.json()).toEqual({ balanceGDT: null })
    expect(mockApiPost).not.toHaveBeenCalled()
  })

  it('answers the sum the GDT server knows under the member address', async () => {
    CONFIG.GDT_ACTIVE = true
    CONFIG.GDT_API_URL = 'http://gdt.test'
    mockApiPost.mockResolvedValue({ success: true, data: { sum: '12.5' } })
    const answer = await ask(`Bearer ${encode(bibi.gradidoId)}`)
    expect(await answer.json()).toEqual({ balanceGDT: 12.5 })
    expect(mockApiPost).toHaveBeenCalledWith('http://gdt.test/GdtEntries/sumPerEmailApi', {
      email: 'bibi@bloxberg.de',
    })
  })

  it('answers no amount where the GDT server fails', async () => {
    CONFIG.GDT_ACTIVE = true
    CONFIG.GDT_API_URL = 'http://gdt.test'
    mockApiPost.mockResolvedValue({ success: false })
    const answer = await ask(`Bearer ${encode(bibi.gradidoId)}`)
    expect(await answer.json()).toEqual({ balanceGDT: null })
  })

  it('answers no amount where the address cannot be read', async () => {
    CONFIG.GDT_ACTIVE = true
    mockDbFindOldestUserContact.mockRejectedValueOnce(new Error('database gone'))
    const answer = await ask(`Bearer ${encode(bibi.gradidoId)}`)
    expect(await answer.json()).toEqual({ balanceGDT: null })
    expect(mockApiPost).not.toHaveBeenCalled()
  })

  it('refuses a request without a token with 401', async () => {
    expect((await ask()).status).toBe(401)
  })
})
