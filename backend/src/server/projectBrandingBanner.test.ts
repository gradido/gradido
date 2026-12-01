import { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { cleanDB, testEnvironmentWithApp } from '@test/helpers'
import { listenOnFreePort } from '@test/listenOnFreePort'
import { AppDatabase, dbUpsertProjectBranding } from 'database'

let db: AppDatabase
let server: Server
let url: string

beforeAll(async () => {
  const testEnv = await testEnvironmentWithApp()
  db = testEnv.db
  server = await listenOnFreePort(testEnv.app)
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/project-branding-banner`
  await cleanDB()
  await dbUpsertProjectBranding({
    name: 'Bannerprojekt',
    alias: 'banner',
    newUserToSpace: false,
    logoUrl: 'https://example.org/banner.png',
  })
  await dbUpsertProjectBranding({ name: 'Ohne Banner', alias: 'nobanner', newUserToSpace: false })
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await cleanDB()
  await db.destroy()
})

describe('GET /api/project-branding-banner/:alias', () => {
  it('answers the banner without a token', async () => {
    const answer = await fetch(`${url}/banner`)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ logoUrl: 'https://example.org/banner.png' })
  })

  it('answers null for a project without a banner', async () => {
    expect(await (await fetch(`${url}/nobanner`)).json()).toEqual({ logoUrl: null })
  })

  it('answers 404 for an unknown alias', async () => {
    expect((await fetch(`${url}/unknown`)).status).toBe(404)
  })
})
