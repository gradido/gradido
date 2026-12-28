// AI-GENERATED — not an architecture reference
import { flushPromises } from '@vue/test-utils'
import { visit } from 'graphql'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  adminOpenMemberMatching,
  supportOpenMemberMatching,
} from '@/graphql/memberMatching.graphql'
import { useMatches } from './useMatches'
import { useMemberMatching } from './useMemberMatching'

const mutate = vi.hoisted(() => vi.fn())
vi.mock('@vue/apollo-composable', () => ({
  useApolloClient: () => ({ client: { mutate } }),
}))
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => ({ communityUuid: 'our-community' }),
}))

const URL_OF_GMS = 'https://gms.example.org/usermap'
const ENTRIES = [{ uuid: 'e1', summary: 'Cello', active: true }]
// Every opening hands out another key, as the server does.
const opening = (token) => ({
  data: {
    adminOpenMemberMatching: {
      gradidoID: 'carla-id',
      alias: 'carla',
      access: { url: URL_OF_GMS, token },
      entries: ENTRIES,
    },
  },
})
const PROFILE = { uuid: 'carla-id', alias: 'carla', location: [9.7, 49.3], type: 1, entries: [] }

let fetchMock

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00Z') })
  mutate.mockReset()
  mutate.mockResolvedValueOnce(opening('key-1')).mockResolvedValueOnce(opening('key-2'))
  fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => PROFILE }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const openCarla = async () => {
  const opened = useMemberMatching({ gradidoID: 'carla-id' })
  await flushPromises()
  return opened
}

describe('useMemberMatching', () => {
  it('brings the entries of the member, and the place the GMS shows them at', async () => {
    const { viewed, refused } = await openCarla()

    expect(viewed.value).toMatchObject({
      alias: 'carla',
      entries: ENTRIES,
      position: { lat: 49.3, lng: 9.7 },
      precision: 'ungefaehr',
    })
    expect(refused.value).toBe(false)
  })

  it('asks the GMS with the key of the member, for the member in our community', async () => {
    await openCarla()

    const [address, { headers }] = fetchMock.mock.calls[0]
    expect(address).toContain('community-user/profile?uuid=carla-id&community=our-community')
    expect(headers.Authorization).toBe('Bearer key-1')
  })

  // Apollo's cache is where the wallet reads its own member's entries from.
  it('keeps what it was handed out of the cache', async () => {
    await openCarla()

    expect(mutate).toHaveBeenCalledWith({
      mutation: adminOpenMemberMatching,
      variables: { gradidoID: 'carla-id' },
      fetchPolicy: 'no-cache',
    })
  })

  it('opens with a support request the matching of whoever filed it', async () => {
    mutate.mockReset().mockResolvedValue({
      data: { supportOpenMemberMatching: opening('key-1').data.adminOpenMemberMatching },
    })
    const { viewed } = useMemberMatching({ supportTicketId: 24 })
    await flushPromises()

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        mutation: supportOpenMemberMatching,
        variables: { supportTicketId: 24 },
      }),
    )
    // the member comes from the server, not from the address
    expect(fetchMock.mock.calls[0][0]).toContain('uuid=carla-id')
    expect(viewed.value.alias).toBe('carla')
  })

  // Every key leaves an event on the server, so the searches of one look share one.
  it('serves five minutes with one key, then asks for another', async () => {
    const { viewed } = await openCarla()
    const { access } = viewed.value

    vi.advanceTimersByTime(4 * 60 * 1000)
    expect((await access()).token).toBe('key-1')
    expect(mutate).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(60 * 1000)
    expect((await access()).token).toBe('key-2')
    expect((await access()).token).toBe('key-2')
    expect(mutate).toHaveBeenCalledTimes(2)
  })

  // The search and the profiles ask at different times, and a key that is kept twice would live
  // twice as long.
  it('lets no key live longer than that in the profiles either', async () => {
    const { viewed } = await openCarla()
    const { profile } = useMatches(viewed.value.access)
    const keyOfLastQuestion = () => fetchMock.mock.calls.at(-1)[1].headers.Authorization

    vi.advanceTimersByTime(4 * 60 * 1000)
    await profile('anna-id', 'our-community')
    expect(keyOfLastQuestion()).toBe('Bearer key-1')

    vi.advanceTimersByTime(60 * 1000)
    await profile('anna-id', 'our-community')
    expect(keyOfLastQuestion()).toBe('Bearer key-2')
  })

  it('asks for another key at once where the GMS refuses the one it has', async () => {
    const { viewed } = await openCarla()

    expect((await viewed.value.access(true)).token).toBe('key-2')
  })

  it.each([
    ['the server refuses', () => mutate.mockReset().mockRejectedValue(new Error('401'))],
    [
      'the GMS does not know the member',
      () => fetchMock.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }),
    ],
    [
      'the GMS names no place',
      () =>
        fetchMock.mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ ...PROFILE, location: null }),
        }),
    ],
  ])('says so where %s, and brings nothing', async (_name, given) => {
    given()
    const { viewed, refused } = await openCarla()

    expect(refused.value).toBe(true)
    expect(viewed.value).toBeNull()
  })

  // What the map reads of an entry (MatchingMap, MyEntry): a field left out of the document would
  // be `undefined` there, and no test with made-up entries would tell.
  it('asks for all the map reads of an entry', () => {
    const fields = new Set()
    visit(adminOpenMemberMatching, {
      Field: ({ name }) => {
        fields.add(name.value)
      },
    })

    for (const field of [
      'uuid',
      'matchingType',
      'summary',
      'details',
      'coreWords',
      'otherWords',
      'remote',
      'active',
      'keyed',
      'exactSentence',
      'updatedAt',
    ]) {
      expect(fields).toContain(field)
    }
  })
})
