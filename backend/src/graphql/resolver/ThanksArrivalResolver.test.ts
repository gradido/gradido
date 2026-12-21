// AI-GENERATED — not an architecture reference
// Unit test: what is asked for, and what goes out with each thank-you. Which thank-yous are
// unanswered is the query's (database/src/queries/transactions.unansweredThanks.test.ts), the whole
// way is in ThanksArrivalResolver.database.test.ts.
import { avatarColorIndex } from 'shared'
import type { Context } from '@/server/context'

const mockDatabase = {
  TransactionTypeId: { CREATION: 1, SEND: 2, RECEIVE: 3 },
  dbFindMemberAvatarTimestamps: jest.fn(),
  dbSelectThankYouGreetingsByLinkIds: jest.fn(),
  dbSelectTransactionPictureHeads: jest.fn(),
  dbSelectUnansweredThanks: jest.fn(),
}
jest.mock('database', () => mockDatabase)
jest.mock('@/server/context', () => ({ getUser: () => ({ id: 11 }) }))
jest.mock('./util/chatRequest', () => ({
  callerOf: () => ({ communityUuid: 'here', gradidoId: 'bibi' }),
}))

const PETER = 12
const BOB = 13
const CAME = new Date('2026-12-18T09:00:00.000Z')

const thanks = (id: number, linkedUserId: number, extra = {}) => ({
  id,
  typeId: 3,
  userId: 11,
  linkedUserId,
  transactionLinkId: null,
  transactionPictureId: null,
  memo: `thanks ${id}`,
  balanceDate: CAME,
  giver: {
    communityUuid: 'here',
    gradidoId: `member ${linkedUserId}`,
    alias: `alias${linkedUserId}`,
    firstName: 'Vera',
    lastName: 'Nachname',
  },
  ...extra,
})

let arrivals: () => Promise<any[]>

beforeAll(async () => {
  const { ThanksArrivalResolver } = await import('./ThanksArrivalResolver')
  arrivals = () => new ThanksArrivalResolver().thanksArrivals({} as Context)
})

beforeEach(() => {
  mockDatabase.dbFindMemberAvatarTimestamps.mockReset().mockResolvedValue(new Map())
  mockDatabase.dbSelectThankYouGreetingsByLinkIds.mockReset().mockResolvedValue(new Map())
  mockDatabase.dbSelectTransactionPictureHeads.mockReset().mockResolvedValue([])
  mockDatabase.dbSelectUnansweredThanks.mockReset()
})

describe('thanksArrivals', () => {
  it('asks for at most ten of the member’s last seven days', async () => {
    jest.useFakeTimers({ now: CAME })
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([])

    expect(await arrivals()).toEqual([])
    expect(mockDatabase.dbSelectUnansweredThanks).toHaveBeenCalledWith(
      { id: 11, communityUuid: 'here', gradidoId: 'bibi' },
      new Date('2026-12-11T09:00:00.000Z'),
      10,
    )
    jest.useRealTimers()
  })

  it('carries the giver with the date of their picture, the greeting and the picture', async () => {
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([
      thanks(2, BOB, { transactionPictureId: 5 }),
      thanks(1, PETER, { transactionLinkId: 7 }),
    ])
    mockDatabase.dbFindMemberAvatarTimestamps.mockResolvedValue(new Map([[BOB, CAME]]))
    mockDatabase.dbSelectThankYouGreetingsByLinkIds.mockResolvedValue(
      new Map([[7, { linkUserId: PETER, greeting: { motif: 'sun', line: null } }]]),
    )
    mockDatabase.dbSelectTransactionPictureHeads.mockResolvedValue([{ id: 5, motif: null }])

    const [fromBob, fromPeter] = await arrivals()

    expect(fromBob).toMatchObject({
      linkedUser: { gradidoID: `member ${BOB}`, alias: `alias${BOB}`, avatarUpdatedAt: CAME },
      linkId: null,
      greeting: null,
      picture: { motif: null, hasPicture: true },
    })
    expect(fromPeter).toMatchObject({
      linkedUser: { gradidoID: `member ${PETER}`, avatarUpdatedAt: null },
      linkId: 7,
      greeting: { motif: 'sun', hasPicture: false },
      picture: null,
    })
  })

  it('says nothing of the giver’s real name but the colour of their circle', async () => {
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([thanks(1, PETER)])

    const [{ linkedUser }] = await arrivals()

    expect(linkedUser.avatarColorIndex).toBe(avatarColorIndex('Vera', 'Nachname'))
    expect(JSON.stringify(linkedUser)).not.toMatch(/Vera|Nachname/)
  })
})
