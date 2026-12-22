// AI-GENERATED — not an architecture reference
import { beforeAll, beforeEach, describe, expect, it, mock, setSystemTime } from 'bun:test'
import type { DocumentNode } from 'graphql'
import '../../test/browserStub'
import { BIBI, member } from '../../test/member'

const HOME = member(BIBI).communityUuid
const ELSEWHERE = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'

// the questions asked, each answered when told to
let asked: { variables: Record<string, unknown>; answer: (value: unknown) => void }[] = []
let keptAnswer: (value: unknown) => void
let keptAsked = 0
const request = mock((document: DocumentNode, variables: Record<string, unknown>) =>
  document === keptPictures
    ? new Promise((resolve) => {
        keptAsked++
        keptAnswer = resolve
      })
    : new Promise((resolve) => {
        asked.push({ variables, answer: resolve })
      }),
)
mock.module('@/graphql/client', () => ({ request }))

const { keptPictures } = await import('@/graphql/pictures')
const { session } = await import('@/data/Session')
const { faceOf } = await import('./pictures')

session.set({ ...session.state, member: member(BIBI) })
const MAY = new Date('2026-05-01T00:00:00Z')
const JUNE = new Date('2026-06-01T00:00:00Z')
const someone = (number: number, avatarUpdatedAt: Date | null = MAY, communityUuid = HOME) => ({
  gradidoID: `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`,
  communityUuid,
  avatarUpdatedAt,
})
const face = (who: ReturnType<typeof someone>, avatar = 'ZmFjZQ==') => ({
  gradidoID: who.gradidoID,
  avatar: `data:image/jpeg;base64,${avatar}`,
  avatarUpdatedAt: who.avatarUpdatedAt,
})
const answered = (faces: ReturnType<typeof face>[]) => ({
  success: true,
  value: { memberAvatars: faces },
})
// the questions of a draw go once it is done
const drawn = () => new Promise((resolve) => setTimeout(resolve))

// someone the member keeps a picture of
const KEPT = someone(1)
// what a face is while the member's own pictures are on their way: they are asked for once a
// page, and again after a failure
let whileKeptAsked: ReturnType<typeof faceOf>
// how often they were asked for: right after the failure, and once its wait is over
const keptAskedAfterFailure: number[] = []
// the faces while they are asked for again, from the draw that asks and from a later one: the
// person's own is here meanwhile
const whileKeptAskedAgain: ReturnType<typeof faceOf>[] = []

beforeAll(async () => {
  setSystemTime(new Date('2026-11-21T10:00:00Z'))
  whileKeptAsked = faceOf(KEPT)
  keptAnswer({ success: false, error: new Error('down') })
  await drawn()
  asked[0].answer(answered([face(KEPT)]))
  await drawn()
  faceOf(KEPT)
  keptAskedAfterFailure.push(keptAsked)
  setSystemTime(new Date('2026-11-21T10:00:01Z'))
  whileKeptAskedAgain.push(faceOf(KEPT))
  keptAskedAfterFailure.push(keptAsked)
  whileKeptAskedAgain.push(faceOf(KEPT))
  keptAnswer({
    success: true,
    value: { keptPictures: [{ ...KEPT, communityUuid: null, picture: 'data:kept' }] },
  })
  await drawn()
  setSystemTime()
})

beforeEach(() => {
  asked = []
})

describe('faceOf', () => {
  it('shows letters until the pictures the member keeps are here, then the kept one first', async () => {
    expect(whileKeptAsked).toEqual({ source: undefined, kept: false })
    expect(faceOf(KEPT)).toEqual({ source: 'data:kept', kept: true })
  })

  it('asks for the pictures the member keeps again after a failure, once its wait is over', () => {
    expect(keptAskedAfterFailure).toEqual([1, 2])
  })

  it('keeps the own face while the pictures the member keeps are asked for again', () => {
    const own = { source: 'data:image/jpeg;base64,ZmFjZQ==', kept: false }
    expect(whileKeptAskedAgain).toEqual([own, own])
  })

  it('asks for the faces a draw misses in one question to each community', async () => {
    const [one, two, far] = [someone(2), someone(3), someone(4, MAY, ELSEWHERE)]
    for (const who of [one, two, one, far]) {
      expect(faceOf(who).source).toBeUndefined()
    }
    await drawn()
    expect(asked.map(({ variables }) => variables)).toEqual([
      {
        refs: [
          { gradidoID: one.gradidoID, communityUuid: HOME },
          { gradidoID: two.gradidoID, communityUuid: HOME },
        ],
      },
      { refs: [{ gradidoID: far.gradidoID, communityUuid: ELSEWHERE }] },
    ])
    asked[0].answer(answered([face(one), face(two)]))
    asked[1].answer(answered([face(far, 'ZmFy')]))
    await drawn()
    expect(faceOf(one).source).toBe('data:image/jpeg;base64,ZmFjZQ==')
    expect(faceOf(far).source).toBe('data:image/jpeg;base64,ZmFy')
  })

  it('asks for a date once, also where it failed, and for a new date again', async () => {
    const who = someone(5)
    faceOf(who)
    await drawn()
    asked[0].answer({ success: false, error: new Error('down') })
    await drawn()
    faceOf(who)
    await drawn()
    expect(asked).toHaveLength(1)
    faceOf(someone(5, JUNE))
    await drawn()
    expect(asked).toHaveLength(2)
  })

  it('lets go of a face withdrawn, on the device as well', async () => {
    const who = someone(6)
    faceOf(who)
    await drawn()
    asked[0].answer(answered([face(who)]))
    await drawn()
    expect(localStorage.getItem(`gradido-avatars:${BIBI}`)).toContain(who.gradidoID)
    expect(faceOf(someone(6, null)).source).toBeUndefined()
    expect(faceOf(who).source).toBeUndefined()
    expect(localStorage.getItem(`gradido-avatars:${BIBI}`)).not.toContain(who.gradidoID)
  })

  it('keeps 200 faces, the oldest go', async () => {
    const first = someone(1000)
    faceOf(first)
    await drawn()
    asked[0].answer(answered([face(first)]))
    await drawn()
    const others = Array.from({ length: 200 }, (_, index) => someone(2000 + index))
    for (const who of others) {
      faceOf(who)
    }
    await drawn()
    // in blocks of what the server takes at once
    expect(asked.slice(1).map(({ variables }) => (variables.refs as unknown[]).length)).toEqual([
      100, 100,
    ])
    asked[1].answer(answered(others.slice(0, 100).map((who) => face(who))))
    asked[2].answer(answered(others.slice(100).map((who) => face(who))))
    await drawn()
    expect(faceOf(others[0]).source).toBeDefined()
    expect(faceOf(first).source).toBeUndefined()
  })
})
