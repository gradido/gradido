// AI-GENERATED — not an architecture reference
import { hasNativeMysql, NativeDatabase, NativeProjectBrandingQueries } from 'shared-native'
import { AppDatabase } from '../AppDatabase'
import { CONFIG } from '../config'
import { dbDeleteAllRowsExceptMigrations } from '../queries/informationSchemaTables'
import { dbUpsertProjectBranding } from '../queries/projectBranding'
import { NativeProjectBrandingRepository } from './NativeProjectBrandingRepository'
import { ProjectBrandingRepository } from './ProjectBrandingRepository'

const db = AppDatabase.getInstance()
let native: NativeDatabase | undefined

beforeAll(async () => {
  await db.init()
  await dbDeleteAllRowsExceptMigrations()
  await dbUpsertProjectBranding({
    name: 'Bannerprojekt',
    alias: 'banner',
    newUserToSpace: false,
    logoUrl: 'https://example.org/banner.png',
  })
  await dbUpsertProjectBranding({ name: 'Ohne Banner', alias: 'nobanner', newUserToSpace: false })
  native = hasNativeMysql
    ? new NativeDatabase({
        host: CONFIG.DB_HOST,
        port: CONFIG.DB_PORT,
        user: CONFIG.DB_USER,
        password: CONFIG.DB_PASSWORD,
        database: CONFIG.DB_DATABASE,
      })
    : undefined
})

afterAll(async () => {
  native?.close()
  await db.destroy()
})

describe.each([
  ['drizzle', () => new ProjectBrandingRepository()],
  ...(hasNativeMysql
    ? [
        [
          'native',
          () => new NativeProjectBrandingRepository(new NativeProjectBrandingQueries(native!)),
        ] as const,
      ]
    : []),
] as const)('ProjectBrandingRepository, %s', (_, make) => {
  it('answers the logo url', async () => {
    expect(await make().logoUrl('banner')).toEqual({
      success: true,
      value: 'https://example.org/banner.png',
    })
  })

  it('answers null for a project without a logo', async () => {
    expect(await make().logoUrl('nobanner')).toEqual({ success: true, value: null })
  })

  it('answers not found for an alias no project has', async () => {
    const result = await make().logoUrl('unknown')
    expect(result.success).toBe(false)
  })
})
