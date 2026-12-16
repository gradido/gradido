// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { splitMemberRefsByCommunity } from './MemberAvatars.logic'

const HOME = Uuid.parse('11111111-1111-4111-8111-111111111111')
const OTHER = Uuid.parse('22222222-2222-4222-8222-222222222222')
const THIRD = Uuid.parse('33333333-3333-4333-8333-333333333333')
const ANNA = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const BEN = Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
const CARLA = Uuid.parse('cccccccc-cccc-4ccc-8ccc-cccccccccccc')
const DORA = Uuid.parse('dddddddd-dddd-4ddd-8ddd-dddddddddddd')

describe('splitMemberRefsByCommunity', () => {
  it('answers a ref without a community, and one of this community, here', () => {
    const { home, foreign } = splitMemberRefsByCommunity(
      [
        { gradidoID: ANNA, communityUuid: null },
        { gradidoID: BEN },
        { gradidoID: CARLA, communityUuid: HOME },
      ],
      HOME,
    )
    expect(home).toEqual([ANNA, BEN, CARLA])
    expect(foreign).toEqual([])
  })

  it('groups the members of other communities by their community', () => {
    const { home, foreign } = splitMemberRefsByCommunity(
      [
        { gradidoID: ANNA, communityUuid: OTHER },
        { gradidoID: BEN, communityUuid: HOME },
        { gradidoID: CARLA, communityUuid: THIRD },
        { gradidoID: DORA, communityUuid: OTHER },
      ],
      HOME,
    )
    expect(home).toEqual([BEN])
    expect(foreign).toEqual([
      [OTHER, [ANNA, DORA]],
      [THIRD, [CARLA]],
    ])
  })

  // A booking list names a member once per booking; each community is asked about each once.
  it('names each member once per community', () => {
    const { home, foreign } = splitMemberRefsByCommunity(
      [
        { gradidoID: ANNA, communityUuid: OTHER },
        { gradidoID: ANNA, communityUuid: OTHER },
        { gradidoID: BEN, communityUuid: HOME },
        { gradidoID: BEN, communityUuid: null },
      ],
      HOME,
    )
    expect(home).toEqual([BEN])
    expect(foreign).toEqual([[OTHER, [ANNA]]])
  })

  // The identity is the pair: the same id in two communities is two people.
  it('keeps the same id apart when two communities carry it', () => {
    const { home, foreign } = splitMemberRefsByCommunity(
      [
        { gradidoID: ANNA, communityUuid: HOME },
        { gradidoID: ANNA, communityUuid: OTHER },
      ],
      HOME,
    )
    expect(home).toEqual([ANNA])
    expect(foreign).toEqual([[OTHER, [ANNA]]])
  })

  it('has nothing to split in an empty list', () => {
    const { home, foreign } = splitMemberRefsByCommunity([], HOME)
    expect(home).toEqual([])
    expect(foreign).toEqual([])
  })
})
