// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test'
import * as v from 'valibot'
import { otherTabStores } from '../../test/browserStub'
import { BIBI, BOB, member, tokenOf } from '../../test/member'

const { DeviceStoreBasicType } = await import('./DeviceStore')
const { MemberStore } = await import('./MemberStore')
const { session } = await import('../data/Session')
// the store reads the member signed in, nothing else of the session
const login = (signedIn: ReturnType<typeof member>) =>
  session.set({ ...session.state, member: signedIn })

const windowLarge = new MemberStore(
  'chat-window-large',
  v.fallback(
    v.pipe(
      v.string(),
      v.transform((kept) => kept === '1'),
    ),
    false,
  ),
  DeviceStoreBasicType.String,
)

beforeEach(() => {
  localStorage.clear()
})

describe('MemberStore', () => {
  it('throws where nobody is signed in', () => {
    expect(() => windowLarge.forSignedInMember()).toThrow('chat-window-large is kept for a member')
  })

  it.each(['', 'chat:window'])('takes no "%s" for a name or a key part', (part) => {
    expect(() => new MemberStore(part, v.unknown(), DeviceStoreBasicType.String)).toThrow()
    login(member(BIBI))
    expect(() => windowLarge.forSignedInMember('overview', part)).toThrow()
  })

  it('reads what the device keeps for the member signed in, each under their own key', () => {
    localStorage.setItem(`chat-window-large:${BIBI}`, '1')
    login(member(BIBI))
    expect(windowLarge.forSignedInMember().key).toBe(`chat-window-large:${BIBI}`)
    expect(windowLarge.forSignedInMember().state).toBe(true)
    login(member(BOB))
    expect(windowLarge.forSignedInMember().state).toBe(false)
  })

  it('is one store to a key, which hears another tab', () => {
    login(member(BIBI))
    const store = windowLarge.forSignedInMember()
    expect(windowLarge.forSignedInMember()).toBe(store)
    // both ways: the store is the one of the test before, and may hold either
    otherTabStores(`chat-window-large:${BIBI}`, '0')
    expect(store.state).toBe(false)
    otherTabStores(`chat-window-large:${BIBI}`, '1')
    expect(store.state).toBe(true)
  })

  describe('with removeOnLogout', () => {
    const KEYS = [`till:${BIBI}`, `till:${BIBI}:stall`, `till:${BOB}`, `till-prefs:${BIBI}`]
    // not read here: the values lie there from before the page was loaded
    new MemberStore('till', v.nullish(v.string()), DeviceStoreBasicType.String, {
      removeOnLogout: true,
    })
    const left = () => KEYS.filter((key) => localStorage.getItem(key))

    beforeEach(() => {
      KEYS.forEach((key) => localStorage.setItem(key, '1'))
      session.updateToken(tokenOf(BIBI))
      login(member(BIBI))
    })
    afterEach(() => setSystemTime())

    it('goes where the token has expired, and only what is of the member', async () => {
      setSystemTime(Date.now() + 24 * 60 * 60 * 1000)
      expect(session.getMember()).toBeNull()
      await session.logout()
      expect(left()).toEqual([`till:${BOB}`, `till-prefs:${BIBI}`])
    })

    it('goes where the server ends the session', () => {
      session.revoke()
      expect(left()).toEqual([`till:${BOB}`, `till-prefs:${BIBI}`])
    })

    it('stays, every bit of it, where nobody was signed in', async () => {
      session.set({ ...session.state, member: null })
      await session.logout()
      expect(left()).toEqual(KEYS)
    })
  })

  it('names what a value is kept for behind the ID, each part after a colon', () => {
    login(member(BIBI))
    expect(windowLarge.forSignedInMember('overview').key).toBe(`chat-window-large:${BIBI}:overview`)
    expect(windowLarge.forSignedInMember('overview')).not.toBe(windowLarge.forSignedInMember())
    expect(windowLarge.forSignedInMember('thanks', '7').key).toBe(
      `chat-window-large:${BIBI}:thanks:7`,
    )
  })
})
