// AI-GENERATED — not an architecture reference
// Unit test: whose matching is handed out, and that no key goes out without its event. That only an
// administrator is let in is ROLES.test.ts's, the whole way through the server is in
// MemberMatchingResolver.database.test.ts.
import { Uuid } from 'shared'
import type { Context } from '@/server/context'

const mockDatabase = {
  EventType: { ADMIN_USER_MATCHING_VIEW: 'ADMIN_USER_MATCHING_VIEW' },
  dbFindUserByGradidoId: jest.fn(),
  dbInsertEvent: jest.fn(),
  dbSelectMatchingEntriesByUserId: jest.fn(),
  getHomeCommunityDrizzle: jest.fn(),
}
const mockAccess = jest.fn()
const mockFindable = jest.fn()
jest.mock('database', () => mockDatabase)
jest.mock('@/server/context', () => ({ getUser: () => ({ id: 1 }) }))
jest.mock('./util/authenticateGmsUserPlayground', () => ({
  authenticateGmsUserPlayground: mockAccess,
}))
jest.mock('./util/findableOnMap', () => ({ isFindableOnMap: mockFindable }))

const HOME = Uuid.fromString('5a7c1f0e-3b2d-4c6a-9e8f-1a2b3c4d5e6f') as Uuid
const CARLA = Uuid.fromString('4a7f3c2e-9b1d-4e8a-a6f0-1c2d3e4f5a6b') as Uuid
const ACCESS = { url: 'https://gms.example.org/map', token: 'key of carla' }

const carla = { id: 17, gradidoId: CARLA, alias: 'carla', foreign: false }

let open: (gradidoID: string) => Promise<unknown>

beforeAll(async () => {
  const { MemberMatchingResolver } = await import('./MemberMatchingResolver')
  open = (gradidoID) =>
    new MemberMatchingResolver().adminOpenMemberMatching(gradidoID, {} as Context)
})

beforeEach(() => {
  mockDatabase.dbFindUserByGradidoId.mockReset().mockResolvedValue({ success: true, value: carla })
  mockDatabase.dbInsertEvent.mockReset().mockResolvedValue(undefined)
  mockDatabase.dbSelectMatchingEntriesByUserId.mockReset().mockResolvedValue([])
  mockDatabase.getHomeCommunityDrizzle
    .mockReset()
    .mockResolvedValue({ communityUuid: HOME, gmsApiKey: 'gms-test-key' })
  mockAccess.mockReset().mockResolvedValue(ACCESS)
  mockFindable.mockReset().mockReturnValue(true)
})

describe('adminOpenMemberMatching', () => {
  it('hands out the entries of the member and the key made for them', async () => {
    mockDatabase.dbSelectMatchingEntriesByUserId.mockResolvedValue([
      { uuid: 'e1', summary: 'Cello', active: true, keyedAt: new Date(), exactSentence: null },
    ])

    expect(await open(CARLA.toString())).toMatchObject({
      alias: 'carla',
      access: ACCESS,
      entries: [{ uuid: 'e1', summary: 'Cello', active: true, keyed: true, exactSentence: false }],
    })
    expect(mockAccess).toHaveBeenCalledWith('gms-test-key', { gradidoID: CARLA })
    expect(mockDatabase.dbSelectMatchingEntriesByUserId).toHaveBeenCalledWith(17)
  })

  it('asks for a member of this community and no other', async () => {
    await open(CARLA.toString())

    const [gradidoId, communityUuid] = mockDatabase.dbFindUserByGradidoId.mock.calls[0]
    expect(gradidoId.equals(CARLA)).toBe(true)
    expect(communityUuid).toBe(HOME)
  })

  it('leaves an event: the member looked at, the administrator who looks', async () => {
    await open(CARLA.toString())

    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledTimes(1)
    expect(mockDatabase.dbInsertEvent).toHaveBeenCalledWith({
      type: 'ADMIN_USER_MATCHING_VIEW',
      affectedUserId: 17,
      actingUserId: 1,
    })
  })

  it('makes no key where the event cannot be written', async () => {
    mockDatabase.dbInsertEvent.mockRejectedValue(new Error('no database'))

    await expect(open(CARLA.toString())).rejects.toThrow('no database')
    expect(mockAccess).not.toHaveBeenCalled()
  })

  it.each([
    ['nobody has', () => mockDatabase.dbFindUserByGradidoId.mockResolvedValue({ success: false })],
    [
      'belongs to a member of another community',
      () =>
        mockDatabase.dbFindUserByGradidoId.mockResolvedValue({
          success: true,
          value: { ...carla, foreign: true },
        }),
    ],
    ['belongs to somebody who is not on the map', () => mockFindable.mockReturnValue(false)],
    [
      'cannot be told apart from another community, the home one having no id',
      () =>
        mockDatabase.getHomeCommunityDrizzle.mockResolvedValue({
          communityUuid: null,
          gmsApiKey: 'gms-test-key',
        }),
    ],
  ])('refuses an id that %s, with no key and no event', async (_name, given) => {
    given()

    await expect(open(CARLA.toString())).rejects.toThrow('MEMBER_MATCHING_NOT_AVAILABLE')
    expect(mockDatabase.dbInsertEvent).not.toHaveBeenCalled()
    expect(mockAccess).not.toHaveBeenCalled()
  })

  it('refuses what is no id without asking the database', async () => {
    await expect(open('carla')).rejects.toThrow('MEMBER_MATCHING_NOT_AVAILABLE')
    expect(mockDatabase.dbFindUserByGradidoId).not.toHaveBeenCalled()
  })
})
