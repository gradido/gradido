// AI-GENERATED — not an architecture reference
// Unit test: which of the thank-yous the query answers are left once the member's own messages are
// known, and what goes out with each. The queries are tested in database/src/queries
// (transactions.unansweredThanks.test.ts, chatConversations.test.ts), the whole way in
// ThanksArrivalResolver.database.test.ts.
import type { Context } from '@/server/context'

const mockDatabase = {
  TransactionTypeId: { CREATION: 1, SEND: 2, RECEIVE: 3 },
  dbFindMemberAvatarTimestamps: jest.fn(),
  dbFindUsersByIds: jest.fn(),
  dbSelectLastOwnDirectMessageAtByPartner: jest.fn(),
  dbSelectThankYouGreetingsByLinkIds: jest.fn(),
  dbSelectTransactionPictureHeads: jest.fn(),
  dbSelectUnansweredThanks: jest.fn(),
}
class mockUser {
  id: number
  constructor(row: { id: number }) {
    this.id = row.id
  }
}
jest.mock('database', () => mockDatabase)
jest.mock('@model/User', () => ({ User: mockUser }))
jest.mock('@/server/context', () => ({ getUser: () => ({ id: 11 }) }))
jest.mock('./util/chatRequest', () => ({ callerOf: () => 'bibi' }))
jest.mock('./util/chatMemberUsers', () => ({ chatMemberKey: (pair: string) => pair }))

const PETER = 12
const BOB = 13
const CAME = new Date('2026-12-18T09:00:00.000Z')
const later = (ms: number) => new Date(CAME.getTime() + ms)

const thanks = (id: number, linkedUserId: number, extra = {}) => ({
  id,
  typeId: 3,
  userId: 11,
  linkedUserId,
  transactionLinkId: null,
  transactionPictureId: null,
  memo: `thanks ${id}`,
  balanceDate: CAME,
  giver: `member ${linkedUserId}`,
  ...extra,
})

let arrivals: () => Promise<any[]>

beforeAll(async () => {
  const { ThanksArrivalResolver } = await import('./ThanksArrivalResolver')
  arrivals = () => new ThanksArrivalResolver().thanksArrivals({} as Context)
})

beforeEach(() => {
  mockDatabase.dbSelectLastOwnDirectMessageAtByPartner.mockReset().mockResolvedValue([])
  mockDatabase.dbFindMemberAvatarTimestamps.mockReset().mockResolvedValue(new Map())
  mockDatabase.dbFindUsersByIds
    .mockReset()
    .mockImplementation(async (ids: number[]) => ids.map((id) => ({ id })))
  mockDatabase.dbSelectThankYouGreetingsByLinkIds.mockReset().mockResolvedValue(new Map())
  mockDatabase.dbSelectTransactionPictureHeads.mockReset().mockResolvedValue([])
  mockDatabase.dbSelectUnansweredThanks.mockReset()
})

describe('thanksArrivals', () => {
  it('leaves out what the member wrote to the giver after, and nothing of another giver', async () => {
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([thanks(2, BOB), thanks(1, PETER)])
    mockDatabase.dbSelectLastOwnDirectMessageAtByPartner.mockResolvedValue([
      { partner: `member ${PETER}`, lastOwnMessageAt: later(1) },
    ])

    expect((await arrivals()).map(({ id }) => id)).toEqual([2])
  })

  it('keeps it where the message was written before it came, or at that very moment', async () => {
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([thanks(2, BOB), thanks(1, PETER)])
    mockDatabase.dbSelectLastOwnDirectMessageAtByPartner.mockResolvedValue([
      { partner: `member ${PETER}`, lastOwnMessageAt: later(0) },
      { partner: `member ${BOB}`, lastOwnMessageAt: later(-1) },
    ])

    expect((await arrivals()).map(({ id }) => id)).toEqual([2, 1])
  })

  it('carries the giver with the date of their picture, the greeting and the picture', async () => {
    mockDatabase.dbSelectUnansweredThanks.mockResolvedValue([
      thanks(2, BOB, { transactionPictureId: 5 }),
      thanks(1, PETER, { transactionLinkId: 7 }),
    ])
    mockDatabase.dbFindMemberAvatarTimestamps.mockResolvedValue(new Map([[BOB, later(0)]]))
    mockDatabase.dbSelectThankYouGreetingsByLinkIds.mockResolvedValue(
      new Map([[7, { linkUserId: PETER, greeting: { motif: 'sun', line: null } }]]),
    )
    mockDatabase.dbSelectTransactionPictureHeads.mockResolvedValue([{ id: 5, motif: null }])

    const [fromBob, fromPeter] = await arrivals()

    expect(fromBob).toMatchObject({
      linkedUser: { id: BOB, avatarUpdatedAt: later(0) },
      linkId: null,
      greeting: null,
      picture: { motif: null, hasPicture: true },
    })
    expect(fromPeter).toMatchObject({
      linkedUser: { id: PETER, avatarUpdatedAt: null },
      linkId: 7,
      greeting: { motif: 'sun', hasPicture: false },
      picture: null,
    })
  })
})
