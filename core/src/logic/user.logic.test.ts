// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as database from 'database'
import { Uuid } from 'shared'
import { storeForeignUser } from './user.logic'

// ⛔ spyOn, not mock.module: Bun cannot restore a module mock and core runs without --isolate.

const member = {
  alias: 'anna',
  gradidoId: Uuid.parse('8e2b5c1d-3f4a-4b6c-9d7e-0a1b2c3d4e5f'),
  communityUuid: Uuid.parse('7a2e4c90-1b5d-4f3a-8c6e-0d9b3f2a1e47'),
}

describe('storeForeignUser', () => {
  let upsertUser: ReturnType<typeof spyOn<typeof database, 'dbUpsertForeignUser'>>
  let upsertDates: ReturnType<typeof spyOn<typeof database, 'dbUpsertForeignMemberAvatarDates'>>
  beforeEach(() => {
    upsertUser = spyOn(database, 'dbUpsertForeignUser').mockResolvedValue({
      success: true,
      value: 31,
    })
    upsertDates = spyOn(database, 'dbUpsertForeignMemberAvatarDates').mockResolvedValue(undefined)
  })
  afterEach(() => {
    upsertUser.mockRestore()
    upsertDates.mockRestore()
  })

  it.each([new Date('2026-09-15T06:00:00.000Z'), null])(
    'files the picture date sent, a withdrawal (null) as well: %p',
    async (avatarUpdatedAt) => {
      expect(await storeForeignUser({ ...member, avatarUpdatedAt })).toEqual({
        success: true,
        value: 31,
      })
      expect(upsertDates.mock.calls[0][0][0]).toMatchObject({
        gradidoId: member.gradidoId,
        communityUuid: member.communityUuid,
        avatarUpdatedAt,
      })
    },
  )

  it('leaves the stored picture date alone where none was sent', async () => {
    expect(await storeForeignUser(member)).toEqual({ success: true, value: 31 })
    expect(upsertDates).not.toHaveBeenCalled()
  })
})
