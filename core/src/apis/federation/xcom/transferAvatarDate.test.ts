// AI-GENERATED — not an architecture reference

import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import * as database from 'database'
import { Uuid } from 'shared'
import { getLogger } from '../../../../../config-schema/test/testSetup.bun'
import { LOG4JS_BASE_CATEGORY_NAME } from '../../../config/const'
import {
  getUserAvatarDateCatched,
  readTransferAvatarDate,
  storeForeignMemberAvatarDate,
} from './transferAvatarDate'

// ⛔ No mock.module('database') here: Bun cannot restore a module mock, and two test files of
// this package already replace that module (validation/user.test.ts).
// storeForeignMemberAvatarDate takes its query as a last parameter instead, the read of
// getUserAvatarDateCatched is replaced with spyOn.

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.federation.xcom.transferAvatarDate`)

const NOW = new Date('2026-09-15T12:00:00.000Z')
const PICTURE_DATE = '2026-09-15T06:00:00.000Z'
const SIGNER = Uuid.parse('56a55482-909e-46a4-bfa2-cd025e894ebb')
// as the payload carries it
const MEMBER = '56a55482-909e-46a4-bfa2-cd025e894ebc'

const failingWith = (message: string) => async () => {
  throw new Error(message)
}

describe('readTransferAvatarDate', () => {
  it('reads an ISO date and nothing else', () => {
    expect(readTransferAvatarDate(PICTURE_DATE, NOW)).toEqual(new Date(PICTURE_DATE))
    for (const value of [null, undefined, 1757916000000, { date: PICTURE_DATE }, 'gestern']) {
      expect(readTransferAvatarDate(value, NOW)).toBeNull()
    }
  })

  // Date.parse would take all four -- the first as March 2nd, the third in this server's time
  // zone. The same moment written the way toISOString writes it is taken.
  it('discards a date that does not print back as the same string', () => {
    for (const value of [
      '2026-02-30T00:00:00.000Z',
      '2026-09-15T06:00:00Z',
      '2026-09-15 06:00:00',
      '2026-09-15T08:00:00.000+02:00',
    ]) {
      expect(Number.isNaN(Date.parse(value))).toBe(false)
      expect(readTransferAvatarDate(value, NOW)).toBeNull()
    }
    expect(readTransferAvatarDate('2026-09-15T06:00:00.000Z', NOW)).toEqual(
      new Date('2026-09-15T06:00:00.000Z'),
    )
  })

  it('discards a date before 2020 and one more than a day ahead', () => {
    expect(readTransferAvatarDate('2020-01-01T00:00:00.000Z', NOW)).toEqual(
      new Date('2020-01-01T00:00:00.000Z'),
    )
    expect(readTransferAvatarDate('2019-12-31T23:59:59.999Z', NOW)).toBeNull()
    expect(readTransferAvatarDate('2026-09-16T12:00:00.000Z', NOW)).toEqual(
      new Date('2026-09-16T12:00:00.000Z'),
    )
    expect(readTransferAvatarDate('2026-09-16T12:00:00.001Z', NOW)).toBeNull()
    expect(readTransferAvatarDate('0001-01-01T00:00:00.000Z', NOW)).toBeNull()
    expect(readTransferAvatarDate('9999-12-31T00:00:00.000Z', NOW)).toBeNull()
  })
})

describe('getUserAvatarDateCatched', () => {
  // ⛔ spyOn, not mock.module: see above.
  let readSpy: ReturnType<typeof spyOn<typeof database, 'dbFindMemberAvatarTimestamp'>>
  beforeEach(() => {
    readSpy = spyOn(database, 'dbFindMemberAvatarTimestamp')
  })
  afterEach(() => {
    readSpy.mockRestore()
  })

  it('takes the date of a member who may be shown and null for one who may not', async () => {
    readSpy.mockResolvedValueOnce(new Date(PICTURE_DATE)).mockResolvedValueOnce(null)

    expect(await getUserAvatarDateCatched(7)).toEqual(new Date(PICTURE_DATE))
    expect(await getUserAvatarDateCatched(7)).toBeNull()
    expect(readSpy).toHaveBeenCalledWith(7)
  })

  it('sends the transfer without a date when the read fails', async () => {
    logger.warn.mockClear()
    readSpy.mockImplementation(failingWith('database gone'))

    expect(await getUserAvatarDateCatched(7)).toBeUndefined()
    expect(logger.warn).toHaveBeenCalledWith(
      'picture date for a transfer not read',
      expect.any(Error),
    )
  })
})

describe('storeForeignMemberAvatarDate', () => {
  const upsert = mock(async (_rows: unknown[]) => undefined)

  beforeEach(() => {
    upsert.mockClear()
    logger.warn.mockClear()
  })

  it('files the date under the pair the caller names, with the time of the check', async () => {
    const before = Date.now()

    await storeForeignMemberAvatarDate(SIGNER, MEMBER, PICTURE_DATE, { upsert })

    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert.mock.calls[0][0]).toEqual([
      {
        communityUuid: SIGNER,
        gradidoId: Uuid.parse(MEMBER),
        avatarUpdatedAt: new Date(PICTURE_DATE),
        checkedAt: expect.any(Date),
      },
    ])
    const [{ checkedAt }] = upsert.mock.calls[0][0] as { checkedAt: Date }[]
    expect(checkedAt.getTime()).toBeGreaterThanOrEqual(before)
  })

  it('files nothing for a missing, null or unusable date and for a gradido id that is not a string', async () => {
    await storeForeignMemberAvatarDate(SIGNER, MEMBER, undefined, { upsert })
    await storeForeignMemberAvatarDate(SIGNER, MEMBER, null, { upsert })
    await storeForeignMemberAvatarDate(SIGNER, MEMBER, 'gestern', { upsert })
    await storeForeignMemberAvatarDate(SIGNER, MEMBER, '1999-01-01T00:00:00.000Z', { upsert })
    await storeForeignMemberAvatarDate(SIGNER, 4711, PICTURE_DATE, { upsert })
    await storeForeignMemberAvatarDate(null, MEMBER, PICTURE_DATE, { upsert })

    expect(upsert).not.toHaveBeenCalled()
    // A server without the field and one with nothing to show are no reason for a log line;
    // a date the other server should not have sent is.
    expect(logger.warn.mock.calls.map((call: unknown[]) => call[1])).toEqual([
      'gestern',
      '1999-01-01T00:00:00.000Z',
    ])
  })

  // What keeps a booked transfer booked: this runs after the money has moved, and a throw would
  // reach the settle that booked it.
  it('does not throw when the write fails', async () => {
    const failing = mock(failingWith('duplicate write refused'))

    await storeForeignMemberAvatarDate(SIGNER, MEMBER, PICTURE_DATE, { upsert: failing })

    expect(failing).toHaveBeenCalledTimes(1)
    expect(logger.warn).toHaveBeenCalledWith(
      'picture date of a member of another community not stored',
      expect.any(Error),
    )
  })
})
