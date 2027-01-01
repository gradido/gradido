// AI-GENERATED — not an architecture reference
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
  mock,
  setSystemTime,
  spyOn,
} from 'bun:test'
import * as v from 'valibot'
import { location, otherTabStores } from '../../test/browserStub'
import { BIBI, BOB, member, tokenOf } from '../../test/member'

const NOW = 1760000000000
const STATE_KEY = 'gradido-frontend'
// The admin and the old wallet each hold a test of their own with the same key.
const AUTH_TOKEN_KEY = 'auth-token'

const kept = (token: string, at = NOW) => JSON.stringify({ token, at })
const keptToken = () => JSON.parse(localStorage.getItem(AUTH_TOKEN_KEY) ?? 'null')

// What the wallet finds at its start: a member kept from a session whose token is gone -- the
// admin interface signed out, and knows nothing of the wallet's entry.
localStorage.setItem(STATE_KEY, JSON.stringify({ member: member(BIBI), language: 'de' }))
const request = mock()
mock.module('@/graphql/client', () => ({ request }))
// the sign-out of a session that runs tells the server first
const restRequest = mock(
  async (
    call: (headers: object) => unknown,
    _schema: unknown,
    _options?: { token?: string; background?: boolean },
  ): Promise<unknown> => {
    call({})
    return { success: true, value: { signedOut: true } }
  },
)
const logoutPost = mock()
const verifyLoginPost = mock()
mock.module('@/rest/client', () => ({
  restRequest,
  restClient: {
    api: { logout: { post: logoutPost }, 'verify-login': { post: verifyLoginPost } },
  },
}))
const { TokenRefused } = await import('@/rest/TokenRefused')
const { AuthToken, authTokenSchema, SessionStateType, session } = await import('./Session')
// after the stub: Mithril takes the browser's frame timer as it loads
const { default: m } = await import('mithril')
/** What the store holds for `token`: with the gradidoID read out of it. */
const parsed = (token: string, at = NOW) => v.parse(authTokenSchema, { token, at })
const memberAtStart = session.state.member
const keptAtStart = localStorage.getItem(STATE_KEY)
const openedAtStart = [...location.assign.mock.calls]
/** `gradidoID` (Bibi where none is given) signed in, with a token received now. */
const signIn = (gradidoID = BIBI) => {
  session.updateToken(tokenOf(gradidoID))
  session.set({ ...session.state, member: member(gradidoID) })
}

/** The store of a tab that starts with `token` kept, or with none. */
const tabWith = (token: string | null, at = NOW) => {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, kept(token, at))
  }
  return new AuthToken()
}

beforeEach(() => {
  // nothing kept: the token store is the session's own, so it is emptied as another tab would
  otherTabStores(null, null)
  request.mockClear()
  restRequest.mockClear()
  verifyLoginPost.mockClear()
  location.reload.mockClear()
  location.assign.mockClear()
  setSystemTime(new Date(NOW))
})

describe('the session', () => {
  it('drops at its start a member kept without a token, keeps the language, and opens nothing', () => {
    expect(memberAtStart).toBeNull()
    expect(JSON.parse(keptAtStart ?? '')).toEqual({
      member: null,
      language: 'de',
      preLoginLanguage: null,
      firstLoginClosed: null,
      mapInvitationShown: false,
    })
    expect(openedAtStart).toEqual([])
  })

  it('logout tells the server, removes the token and the member, keeps the language, and opens the sign-in', async () => {
    signIn()
    session.set({ ...session.state, language: 'de' })
    await session.logout()
    expect(restRequest).toHaveBeenCalledTimes(1)
    expect(session.authToken).toBeNull()
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    // the member kept goes with the token: the wallet loaded anew drops it at its start
    expect(session.member).toBeNull()
    expect(session.state.language).toBe('de')
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('logout keeps a language chosen while nobody was signed in, for the next sign-in', async () => {
    // a token lay there, but nobody had signed in with it: the server is not told
    session.updateToken(tokenOf(BIBI))
    session.set({ ...session.state, language: 'fr', preLoginLanguage: 'fr' })
    await session.logout()
    expect(restRequest).not.toHaveBeenCalled()
    expect(session.state).toMatchObject({ member: null, language: 'fr', preLoginLanguage: 'fr' })
  })

  it('logout leaves the session alone that another tab signed in while the server answered', async () => {
    signIn()
    restRequest.mockImplementationOnce(async () => {
      session.updateToken(tokenOf(BOB))
      session.set({ ...session.state, member: member(BOB) })
      return { success: true, value: { signedOut: true } }
    })
    await session.logout()
    expect(session.authToken?.token).toBe(tokenOf(BOB))
    expect(session.state.member?.gradidoID).toBe(BOB)
    expect(location.assign).not.toHaveBeenCalled()
  })

  // the other tab writes the token first, the member after it: here the member is still Bibi
  it("logout leaves another member's token alone that came before their member", async () => {
    signIn()
    restRequest.mockImplementationOnce(async () => {
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      return { success: true, value: { signedOut: true } }
    })
    await session.logout()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
    expect(location.assign).not.toHaveBeenCalled()
  })

  // written there, and this tab not told yet: the storage event comes as a task of its own
  it("logout leaves another member's token alone that this tab has not heard of yet", async () => {
    signIn()
    restRequest.mockImplementationOnce(async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      return { success: true, value: { signedOut: true } }
    })
    await session.logout()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
    expect(location.assign).not.toHaveBeenCalled()
  })

  // the admin interface shares the tokens, not the member, and signed Bob in
  it("logout leaves another member's tokens alone that were there before it", async () => {
    signIn()
    const liteOfBob = JSON.stringify({ token: 'lite_bob', member: BOB })
    otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
    otherTabStores('gradido-lite-token', liteOfBob)
    await session.logout()
    expect(restRequest).not.toHaveBeenCalled()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
    expect(localStorage.getItem('gradido-lite-token')).toBe(liteOfBob)
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('logout ends the session where the token was only renewed meanwhile', async () => {
    signIn()
    restRequest.mockImplementationOnce(async () => {
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BIBI, { iat: 2 })))
      return { success: true, value: { signedOut: true } }
    })
    await session.logout()
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('logout ends the session where the token came into its last seconds while the server answered', async () => {
    signIn()
    setSystemTime(new Date(NOW + 590_000))
    restRequest.mockImplementationOnce(async () => {
      setSystemTime(new Date(NOW + 596_000))
      return { success: true, value: { signedOut: true } }
    })
    await session.logout()
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  // a page for members opened without a token (routes.ts, `authGuard`)
  it('logout opens the sign-in, unasked, where no token is kept', async () => {
    await session.logout()
    expect(restRequest).not.toHaveBeenCalled()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })
})

describe('signInWithKeptToken', () => {
  const answeringMember = (gradidoID: string) =>
    restRequest.mockImplementationOnce(async (call) => {
      call({})
      return { success: true, value: member(gradidoID) }
    })

  it("signs in the member the server names, the kept token's own, and keeps the token", async () => {
    session.updateToken(tokenOf(BOB))
    answeringMember(BOB)
    expect(await session.signInWithKeptToken()).toBe(true)
    // asked with the kept token: no member here it belongs to
    expect(restRequest.mock.calls[0][2]).toEqual({ token: tokenOf(BOB) })
    expect(verifyLoginPost).toHaveBeenCalledWith(undefined, { headers: {} })
    expect(session.state.member?.gradidoID).toBe(BOB)
    expect(session.authToken?.token).toBe(tokenOf(BOB))
  })

  // the hour run out, and the member kept by a wallet before a change of `memberSchema`, which
  // drops it: "Angemeldet bleiben" is not to end with an update
  it("signs in with the device's long-lived token where the hour's is gone", async () => {
    otherTabStores('gradido-lite-token', JSON.stringify({ token: 'lite_bob', member: BOB }))
    otherTabStores(STATE_KEY, JSON.stringify({ member: { ...member(BOB), aliasSettled: null } }))
    expect(session.state.member).toBeNull()
    answeringMember(BOB)
    expect(await session.signInWithKeptToken()).toBe(true)
    expect(restRequest.mock.calls[0][2]).toEqual({ token: 'lite_bob' })
    expect(session.state.member?.gradidoID).toBe(BOB)
    expect(session.getSessionStateType()).toBe(SessionStateType.Lite)
  })

  const answeringFailure = (error: Error) =>
    restRequest.mockImplementationOnce(async () => ({ success: false, error }))

  it('puts away a token the server refuses, also where its member is still signed in here', async () => {
    signIn()
    answeringFailure(new TokenRefused('Unauthorized'))
    expect(await session.signInWithKeptToken()).toBe(false)
    expect(keptToken()).toBeNull()
    expect(restRequest).toHaveBeenCalledTimes(1)
    // the page asked for is not left
    expect(location.assign).not.toHaveBeenCalled()
  })

  it("asks with the device's long-lived token where the hour's is refused", async () => {
    signIn()
    otherTabStores('gradido-lite-token', JSON.stringify({ token: 'lite_bibi', member: BIBI }))
    answeringFailure(new TokenRefused('Unauthorized'))
    answeringMember(BIBI)
    expect(await session.signInWithKeptToken()).toBe(true)
    expect(restRequest.mock.calls.map(([, , options]) => options?.token)).toEqual([
      tokenOf(BIBI),
      'lite_bibi',
    ])
    expect(session.getSessionStateType()).toBe(SessionStateType.Lite)
  })

  it('keeps the session where the server could not be asked', async () => {
    signIn()
    answeringFailure(new Error('the server answered 500'))
    expect(await session.signInWithKeptToken()).toBe(true)
    expect(keptToken()?.token).toBe(tokenOf(BIBI))
  })

  it('signs in nobody, and asks nothing, without a token', async () => {
    expect(await session.signInWithKeptToken()).toBe(false)
    expect(restRequest).not.toHaveBeenCalled()
  })
})

describe('loginFromAdmin', () => {
  // the way on is Mithril's router, which has no window here
  spyOn(m.route, 'set').mockImplementation(() => undefined)
  const answering = (gradidoID: string, meanwhile?: () => void) =>
    restRequest.mockImplementationOnce(async () => {
      meanwhile?.()
      return { success: true, value: member(gradidoID) }
    })

  it('signs in the member the server names for the token kept', async () => {
    session.updateToken(tokenOf(BIBI))
    answering(BIBI)
    await session.loginFromAdmin({})
    expect(session.state.member?.gradidoID).toBe(BIBI)
  })

  it('ends the session at the sign-in where the token handed over cannot be read', async () => {
    session.updateToken(tokenOf(BOB))
    await session.loginFromAdmin({ token: 'no-dots' })
    expect(restRequest).not.toHaveBeenCalled()
    expect(keptToken()).toBeNull()
    expect(session.state.member).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it("signs in nobody where another tab put another member's token meanwhile", async () => {
    session.updateToken(tokenOf(BIBI))
    answering(BIBI, () => otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB))))
    await session.loginFromAdmin({})
    expect(session.state.member).toBeNull()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
  })
})

describe('where another tab changes the session', () => {
  const otherTabSignsIn = (gradidoID: string | null, language = 'de') =>
    otherTabStores(STATE_KEY, JSON.stringify({ member: gradidoID && member(gradidoID), language }))
  const signedInAs = async (gradidoID: string) => {
    session.updateToken(tokenOf(gradidoID))
    await session.login({ ...member(gradidoID), language: 'de' })
  }

  it('reloads where somebody else signs in', async () => {
    await signedInAs(BIBI)
    otherTabSignsIn(BOB)
    expect(location.reload).toHaveBeenCalledTimes(1)
  })

  it('reloads where the member signs out, or all of localStorage is cleared', async () => {
    await signedInAs(BIBI)
    otherTabSignsIn(null)
    expect(location.reload).toHaveBeenCalledTimes(1)

    await signedInAs(BIBI)
    location.reload.mockClear()
    otherTabStores(null, null)
    expect(location.reload).toHaveBeenCalled()
  })

  // the admin interface shares the token, not the session's state, and signs out by removing it
  it('reloads where the token is removed', async () => {
    await signedInAs(BIBI)
    otherTabStores(AUTH_TOKEN_KEY, null)
    expect(location.reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload where the token is renewed for the same member', async () => {
    await signedInAs(BIBI)
    otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BIBI, { iat: 2 })))
    expect(location.reload).not.toHaveBeenCalled()
  })

  it('does not reload for another change of the same member', async () => {
    await signedInAs(BIBI)
    otherTabSignsIn(BIBI, 'fr')
    expect(location.reload).not.toHaveBeenCalled()
  })
})

describe('AuthToken', () => {
  describe('at its start', () => {
    it('has the token kept, with the time it was received', () => {
      expect(tabWith(tokenOf(BIBI)).state).toEqual({
        token: tokenOf(BIBI),
        at: NOW,
        tokenMemberId: BIBI,
        endsAt: NOW + 600_000,
      })
    })

    it('has none where none is kept, or what is kept is no token with its time', () => {
      expect(tabWith(null).state).toBeNull()
      localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify({ token: '', at: NOW }))
      expect(new AuthToken().state).toBeNull()
      localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify({ token: tokenOf(BIBI) }))
      expect(new AuthToken().state).toBeNull()
      localStorage.setItem(AUTH_TOKEN_KEY, 'not json')
      expect(new AuthToken().state).toBeNull()
    })

    // the admin and the Vue wallet count the lite token only while this one names the member
    it('keeps a token that has ended, and does not use it', () => {
      const ended = tabWith(tokenOf(BIBI), NOW - 600_000)
      expect(ended.state?.token).toBe(tokenOf(BIBI))
      expect(keptToken()?.token).toBe(tokenOf(BIBI))
      expect(ended.validToken()).toBeNull()
    })

    // what lies in localStorage must not keep the wallet from starting
    it('has none for a token that cannot be read, names no gradido ID, or has no end', () => {
      expect(tabWith(tokenOf(BIBI, { exp: undefined })).state).toBeNull()
      expect(tabWith('no-dots').state).toBeNull()
      expect(tabWith('header.%%%.signature').state).toBeNull()
      expect(tabWith(`header.${btoa('no json')}.signature`).state).toBeNull()
      expect(tabWith(tokenOf(undefined)).state).toBeNull()
      expect(tabWith(tokenOf('dlt-connector')).state).toBeNull()
    })
  })

  describe('set', () => {
    it('keeps the token of a sign-in, and neither reloads nor opens the sign-in', () => {
      const store = tabWith(null)
      store.set(parsed(tokenOf(BIBI)))
      expect(keptToken()).toEqual(parsed(tokenOf(BIBI)))
      expect(location.reload).not.toHaveBeenCalled()
      expect(location.assign).not.toHaveBeenCalled()
    })

    // `sub` in capitals and a payload with the two characters base64url writes otherwise
    it('takes a renewal for the same member without a reload', () => {
      const store = tabWith(tokenOf(BIBI))
      const renewed = tokenOf(BIBI.toUpperCase(), { note: '??>>' })
      expect(renewed).toMatch(/\.[^.]*[-_][^.]*\./)
      store.set(parsed(renewed, NOW + 1000))
      expect(keptToken()).toEqual({
        token: renewed,
        at: NOW + 1000,
        tokenMemberId: BIBI,
        endsAt: NOW + 601_000,
      })
      expect(location.reload).not.toHaveBeenCalled()
    })

    // The stores and the drafts of this tab are Bibi's: everything starts over.
    it('reloads where the token names somebody else than the one before', () => {
      const store = tabWith(tokenOf(BIBI))
      store.set(parsed(tokenOf(BOB)))
      expect(location.reload).toHaveBeenCalledTimes(1)
      expect(keptToken()).toEqual(parsed(tokenOf(BOB)))
    })

    // the page to open is the sign-out's to say (Session.logout)
    it('removes the token, and opens nothing', () => {
      const signedIn = tabWith(tokenOf(BIBI))
      signedIn.set(null)
      expect(signedIn.state).toBeNull()
      expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
      expect(location.assign).not.toHaveBeenCalled()
    })
  })

  describe('where another tab changes the kept token', () => {
    it('takes over a renewal for the member signed in here, and does not write it again', () => {
      const store = tabWith(tokenOf(BIBI, { iat: 1 }))
      const written = spyOn(localStorage, 'setItem')
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BIBI, { iat: 2 })))
      expect(store.state?.token).toBe(tokenOf(BIBI, { iat: 2 }))
      expect(location.reload).not.toHaveBeenCalled()
      expect(written).not.toHaveBeenCalled()
      written.mockRestore()
    })

    it('takes the token where nobody is signed in here, without a reload', () => {
      const store = tabWith(null)
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      expect(store.state?.token).toBe(tokenOf(BOB))
      expect(location.reload).not.toHaveBeenCalled()
    })

    it('does not reload where no token was kept here either', () => {
      tabWith(null)
      otherTabStores(AUTH_TOKEN_KEY, null)
      expect(location.reload).not.toHaveBeenCalled()
    })

    it('leaves alone a change of any other key', () => {
      const store = tabWith(tokenOf(BIBI))
      otherTabStores('gradido-theme-mode', 'dark')
      expect(store.state?.token).toBe(tokenOf(BIBI))
      expect(location.reload).not.toHaveBeenCalled()
      expect(location.assign).not.toHaveBeenCalled()
    })
  })
})

describe('getSessionStateType', () => {
  it('is none where no token is kept', () => {
    session.set({ ...session.state, member: member(BIBI) })
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
    expect(session.member).toBeNull()
  })

  // the admin interface signed Bob in: it shares the token, not the member kept here
  it("is none, and no moderator, where the kept token is another member's", () => {
    session.updateToken(tokenOf(BOB))
    session.set({ ...session.state, member: { ...member(BIBI), role: 'ADMIN' } })
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
    expect(session.isModerator()).toBe(false)
    expect(session.authToken).toBeNull()
    expect(session.validToken()).toBeNull()
  })

  // a token nobody signed in with yet: /authenticate, before the server said whose it is
  it('is none where nobody signed in with the token kept', () => {
    session.updateToken(tokenOf(BIBI))
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
  })

  // counted from when this device received the token, with the token's own lifetime
  it("is full until five seconds before the token ends, by this device's clock", () => {
    session.updateToken(tokenOf(BIBI, { iat: 1_000_000, exp: 1_000_600 }))
    session.set({ ...session.state, member: member(BIBI) })
    setSystemTime(new Date(NOW + 594_999))
    expect(session.getSessionStateType()).toBe(SessionStateType.Full)
    expect(session.authToken?.token).toBe(tokenOf(BIBI, { iat: 1_000_000, exp: 1_000_600 }))
    expect(session.getAuthTokenValidSeconds()).toBe(6)
    setSystemTime(new Date(NOW + 595_000))
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
    expect(session.authToken).toBeNull()
  })

  it('takes the end the token names where it does not say when it was issued', () => {
    session.updateToken(tokenOf(BIBI, { iat: undefined, exp: NOW / 1000 + 60 }))
    session.set({ ...session.state, member: member(BIBI) })
    setSystemTime(new Date(NOW + 54_999))
    expect(session.getSessionStateType()).toBe(SessionStateType.Full)
    setSystemTime(new Date(NOW + 55_000))
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
  })
})

describe('updateToken', () => {
  // the answer to a question of the member before: not theirs to renew
  it('takes no token for a member who is no longer the one signed in', () => {
    signIn()
    expect(session.updateToken(tokenOf(BOB), BOB)).toBe(false)
    expect(session.authToken?.token).toBe(tokenOf(BIBI))
    expect(session.updateToken(tokenOf(BIBI, { iat: 1 }), BIBI)).toBe(true)
    expect(session.authToken?.token).toBe(tokenOf(BIBI, { iat: 1 }))
  })
})

describe('revoke', () => {
  it('signs out the member, removes the token it is given, and opens where it is told', () => {
    signIn()
    session.updateToken('lite_bibi')
    session.revoke('lite_bibi', '/elsewhere')
    expect(session.state.member).toBeNull()
    expect(localStorage.getItem('gradido-lite-token')).toBeNull()
    expect(keptToken()?.token).toBe(tokenOf(BIBI))
    expect(location.assign).toHaveBeenCalledWith('/elsewhere')
  })
})

describe('the end of the token', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW })
  })
  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
  })
  // the clock goes with the timers
  const end = () => jest.advanceTimersByTime(600_000)

  it('signs out, unasked, without the long-lived sign-in', () => {
    signIn()
    end()
    expect(restRequest).not.toHaveBeenCalled()
    expect(keptToken()).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('only redraws with the long-lived sign-in', () => {
    const redraw = spyOn(m, 'redraw').mockImplementation(
      Object.assign(() => undefined, { sync: () => undefined }),
    )
    signIn()
    session.updateToken('lite_bibi')
    end()
    expect(location.assign).not.toHaveBeenCalled()
    expect(session.getSessionStateType()).toBe(SessionStateType.Lite)
    expect(redraw).toHaveBeenCalled()
    redraw.mockRestore()
  })

  // another tab renewed it: this one does not hear of it, and looks again at the old end
  it('waits for the new end where the token was renewed meanwhile', () => {
    signIn()
    localStorage.setItem(AUTH_TOKEN_KEY, kept(tokenOf(BIBI), NOW + 300_000))
    end()
    expect(location.assign).not.toHaveBeenCalled()
    expect(session.getSessionStateType()).toBe(SessionStateType.Full)
    jest.advanceTimersByTime(300_000)
    expect(location.assign).toHaveBeenCalledWith('/login')
  })
})

// "Angemeldet bleiben": the device's long-lived sign-in, in the old wallet's key and form
describe('the long-lived sign-in', () => {
  const LITE_TOKEN_KEY = 'gradido-lite-token'
  /** Bibi signed in, keeping the device signed in with `token`, the hour run out. */
  const hourOver = (token?: string) => {
    signIn()
    if (token) {
      session.updateToken(token)
    }
    setSystemTime(new Date(NOW + 600_000))
  }

  it('signs nobody in after the hour without it', () => {
    hourOver()
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
    expect(session.validToken()).toBeNull()
  })

  it('keeps the member signed in after the hour, and asks with its token', () => {
    hourOver('lite_bibi')
    expect(session.getSessionStateType()).toBe(SessionStateType.Lite)
    expect(session.member?.gradidoID).toBe(BIBI)
    expect(session.authToken).toBeNull()
    expect(session.authTokenLite?.token).toBe('lite_bibi')
    expect(session.validToken()).toBe('lite_bibi')
  })

  it('is kept with the member it belongs to', () => {
    signIn()
    session.updateToken('lite_bibi')
    expect(JSON.parse(localStorage.getItem(LITE_TOKEN_KEY) ?? 'null')).toEqual({
      token: 'lite_bibi',
      member: BIBI,
    })
  })

  // the admin and the Vue wallet read and write it in the same form
  it('is read where another app kept it', () => {
    hourOver()
    localStorage.setItem(LITE_TOKEN_KEY, JSON.stringify({ token: 'lite_bibi', member: BIBI }))
    expect(session.getSessionStateType()).toBe(SessionStateType.Lite)
    expect(session.authTokenLite?.token).toBe('lite_bibi')
  })

  it('asks with the token of the hour while it runs', () => {
    signIn()
    session.updateToken('lite_bibi')
    expect(session.validToken()).toBe(tokenOf(BIBI))
  })

  // Bob signed in on this device before: his long-lived sign-in is not Bibi's
  it("is none for another member's long-lived token", () => {
    signIn(BOB)
    session.updateToken('lite_bob')
    hourOver()
    expect(session.getSessionStateType()).toBe(SessionStateType.None)
    expect(session.authTokenLite).toBeNull()
    expect(session.validToken()).toBeNull()
  })

  it('is replaced by the one the new password came with', () => {
    signIn()
    otherTabStores('gradido-lite-token', JSON.stringify({ token: 'before', member: BIBI }))
    session.replaceLiteToken('before', 'after')
    expect(session.authTokenLite?.token).toBe('after')
  })

  it('is none where the change brought none', () => {
    signIn()
    otherTabStores('gradido-lite-token', JSON.stringify({ token: 'before', member: BIBI }))
    session.replaceLiteToken('before', null)
    expect(session.authTokenLite).toBeNull()
  })

  // signed out meanwhile, and in again: the new one keeps a sign-in nobody asked for
  it('stays away where another took the place of the one replaced', () => {
    signIn()
    otherTabStores('gradido-lite-token', JSON.stringify({ token: 'since', member: BIBI }))
    session.replaceLiteToken('before', 'after')
    expect(session.authTokenLite?.token).toBe('since')
  })

  it('is kept for the member as ticked at the sign-in', async () => {
    signIn()
    await session.login({ ...member(BIBI), liteToken: 'lite_new' })
    expect(session.authTokenLite?.token).toBe('lite_new')
  })

  // the admin interface hands over no long-lived sign-in
  it('stays where the sign-in brings none', async () => {
    signIn()
    session.updateToken('lite_bibi')
    await session.login(member(BIBI))
    expect(session.authTokenLite?.token).toBe('lite_bibi')
  })

  it('ends with the sign-out, at the server as well', async () => {
    hourOver('lite_bibi')
    await session.logout()
    expect(logoutPost).toHaveBeenCalledWith({ liteToken: 'lite_bibi' }, { headers: {} })
    expect(restRequest.mock.calls[0][2]).toEqual({
      token: 'lite_bibi',
      background: true,
    })
    expect(localStorage.getItem(LITE_TOKEN_KEY)).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })
})
