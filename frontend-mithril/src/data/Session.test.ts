// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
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
// the sign-out of a session that runs tells the server first
const request = mock(async (): Promise<unknown> => ({ success: true, value: { logout: true } }))
mock.module('@/graphql/client', () => ({ request }))
const { AuthToken, authTokenSchema, session } = await import('./Session')
// after the stub: Mithril takes the browser's frame timer as it loads
const { default: m } = await import('mithril')
/** What the store holds for `token`: with the gradidoID read out of it. */
const parsed = (token: string, at = NOW) => v.parse(authTokenSchema, { token, at })
const memberAtStart = session.state.member
const keptAtStart = localStorage.getItem(STATE_KEY)
const openedAtStart = [...location.assign.mock.calls]
/** Bibi signed in, with a token received now. */
const signIn = () => {
  session.updateToken(tokenOf(BIBI))
  session.set({ ...session.state, member: member(BIBI) })
}

/** The store of a tab that starts with `token` kept, or with none. */
const tabWith = (token: string | null) => {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, kept(token))
  }
  return new AuthToken()
}

beforeEach(() => {
  // nothing kept: the token store is the session's own, so it is emptied as another tab would
  otherTabStores(null, null)
  request.mockClear()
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
    })
    expect(openedAtStart).toEqual([])
  })

  it('logout tells the server, removes the token and the member, keeps the language, and opens the sign-in', async () => {
    signIn()
    session.set({ ...session.state, language: 'de' })
    await session.logout()
    expect(request).toHaveBeenCalledTimes(1)
    expect(session.authToken).toBeUndefined()
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(JSON.parse(localStorage.getItem(STATE_KEY) ?? '')).toEqual({
      member: null,
      language: 'de',
      preLoginLanguage: null,
    })
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('logout keeps a language chosen while nobody was signed in, for the next sign-in', async () => {
    // a token lay there, but nobody had signed in with it: the server is not told
    session.updateToken(tokenOf(BIBI))
    session.set({ ...session.state, language: 'fr', preLoginLanguage: 'fr' })
    await session.logout()
    expect(request).not.toHaveBeenCalled()
    expect(session.state).toMatchObject({ member: null, language: 'fr', preLoginLanguage: 'fr' })
  })

  it('logout leaves the session alone that another tab signed in while the server answered', async () => {
    signIn()
    request.mockImplementationOnce(async () => {
      session.updateToken(tokenOf(BOB))
      session.set({ ...session.state, member: member(BOB) })
      return { success: true, value: { logout: true } }
    })
    await session.logout()
    expect(session.authToken).toBe(tokenOf(BOB))
    expect(session.state.member?.gradidoID).toBe(BOB)
    expect(location.assign).not.toHaveBeenCalled()
  })

  // the other tab writes the token first, the member after it: here the member is still Bibi
  it("logout leaves another member's token alone that came before their member", async () => {
    signIn()
    request.mockImplementationOnce(async () => {
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      return { success: true, value: { logout: true } }
    })
    await session.logout()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
    expect(location.assign).not.toHaveBeenCalled()
  })

  // written there, and this tab not told yet: the storage event comes as a task of its own
  it("logout leaves another member's token alone that this tab has not heard of yet", async () => {
    signIn()
    request.mockImplementationOnce(async () => {
      localStorage.setItem(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      return { success: true, value: { logout: true } }
    })
    await session.logout()
    expect(keptToken()?.token).toBe(tokenOf(BOB))
    expect(location.assign).not.toHaveBeenCalled()
  })

  it('logout ends the session where the token was only renewed meanwhile', async () => {
    signIn()
    request.mockImplementationOnce(async () => {
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BIBI, { iat: 2 })))
      return { success: true, value: { logout: true } }
    })
    await session.logout()
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  // a page for members opened without a token (routes.ts, `authGuard`)
  it('logout opens the sign-in, unasked, where no token is kept', async () => {
    await session.logout()
    expect(request).not.toHaveBeenCalled()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })
})

describe('signInWithKeptToken', () => {
  it("signs in the member the server names, the kept token's own, and keeps the token", async () => {
    session.updateToken(tokenOf(BOB))
    request.mockImplementationOnce(async () => ({
      success: true,
      value: { verifyLogin: member(BOB) },
    }))
    expect(await session.signInWithKeptToken()).toBe(true)
    expect(session.state.member?.gradidoID).toBe(BOB)
    expect(session.authToken).toBe(tokenOf(BOB))
  })

  it('signs in nobody, and asks nothing, without a token', async () => {
    expect(await session.signInWithKeptToken()).toBe(false)
    expect(request).not.toHaveBeenCalled()
  })
})

describe('loginFromAdmin', () => {
  // the way on is Mithril's router, which has no window here
  spyOn(m.route, 'set').mockImplementation(() => undefined)
  const answering = (gradidoID: string, meanwhile?: () => void) =>
    request.mockImplementationOnce(async () => {
      meanwhile?.()
      return { success: true, value: { verifyLogin: member(gradidoID) } }
    })

  it('signs in the member the server names for the token kept', async () => {
    session.updateToken(tokenOf(BIBI))
    answering(BIBI)
    await session.loginFromAdmin({})
    expect(session.state.member?.gradidoID).toBe(BIBI)
  })

  // from another origin: the token kept here is of an earlier session, nobody the admin meant
  it('puts the kept token away, unasked, where the one handed over cannot be read', async () => {
    session.updateToken(tokenOf(BOB))
    await session.loginFromAdmin({ token: 'no-dots' })
    expect(request).not.toHaveBeenCalled()
    expect(session.authToken).toBeUndefined()
    expect(session.state.member).toBeNull()
    // loaded anew at the page asked for: one for members asks for the sign-in there
    expect(location.assign).toHaveBeenCalledWith('/overview')
  })

  it("signs in nobody where another tab put another member's token meanwhile", async () => {
    session.updateToken(tokenOf(BIBI))
    answering(BIBI, () => otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB))))
    await session.loginFromAdmin({})
    expect(session.state.member).toBeNull()
    expect(session.authToken).toBe(tokenOf(BOB))
  })
})

describe('AuthTokenStore', () => {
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
      expect(new AuthTokenStore().state).toBeNull()
      localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify({ token: tokenOf(BIBI) }))
      expect(new AuthTokenStore().state).toBeNull()
      localStorage.setItem(AUTH_TOKEN_KEY, 'not json')
      expect(new AuthTokenStore().state).toBeNull()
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

    it('reloads where somebody else signs in', () => {
      tabWith(tokenOf(BIBI))
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      expect(location.reload).toHaveBeenCalledTimes(1)
    })

    it('takes the token where nobody is signed in here, without a reload', () => {
      const store = tabWith(null)
      otherTabStores(AUTH_TOKEN_KEY, kept(tokenOf(BOB)))
      expect(store.state?.token).toBe(tokenOf(BOB))
      expect(location.reload).not.toHaveBeenCalled()
    })

    it('has none where the token is gone, or all of localStorage cleared, and reloads', () => {
      const store = tabWith(tokenOf(BIBI))
      otherTabStores(AUTH_TOKEN_KEY, null)
      expect(store.state).toBeNull()
      expect(location.reload).toHaveBeenCalledTimes(1)

      const other = tabWith(tokenOf(BIBI))
      otherTabStores(null, null)
      expect(other.state).toBeNull()
      expect(location.reload).toHaveBeenCalledTimes(2)
      expect(location.assign).not.toHaveBeenCalled()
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

describe('isLoggedIn', () => {
  it('is no where no token is kept', () => {
    session.set({ ...session.state, member: member(BIBI) })
    expect(session.isLoggedIn()).toBe(false)
  })

  // the admin interface signed Bob in: it shares the token, not the member kept here
  it("is no, and no moderator, where the kept token is another member's", () => {
    session.updateToken(tokenOf(BOB))
    session.set({ ...session.state, member: { ...member(BIBI), role: 'ADMIN' } })
    expect(session.isLoggedIn()).toBe(false)
    expect(session.isModerator()).toBe(false)
  })

  // a token nobody signed in with yet: /authenticate, before the server said whose it is
  it('is no where nobody signed in with the token kept', () => {
    session.updateToken(tokenOf(BIBI))
    expect(session.isLoggedIn()).toBe(false)
  })

  // counted from when this device received the token, with the token's own lifetime
  it("is yes until five seconds before the token ends, by this device's clock", () => {
    session.updateToken(tokenOf(BIBI, { iat: 1_000_000, exp: 1_000_600 }))
    session.set({ ...session.state, member: member(BIBI) })
    setSystemTime(new Date(NOW + 594_999))
    expect(session.isLoggedIn()).toBe(true)
    setSystemTime(new Date(NOW + 595_000))
    expect(session.isLoggedIn()).toBe(false)
  })

  it('takes the end the token names where it does not say when it was issued', () => {
    session.updateToken(tokenOf(BIBI, { iat: undefined, exp: NOW / 1000 + 60 }))
    session.set({ ...session.state, member: member(BIBI) })
    setSystemTime(new Date(NOW + 54_999))
    expect(session.isLoggedIn()).toBe(true)
    setSystemTime(new Date(NOW + 55_000))
    expect(session.isLoggedIn()).toBe(false)
  })
})

// "Angemeldet bleiben": the device's long-lived sign-in, in the old wallet's key and form
describe('the long-lived sign-in', () => {
  const LITE_TOKEN_KEY = 'gradido-lite-token'
  const keepLite = (gradidoID: string, token = 'lite_bibi') =>
    localStorage.setItem(LITE_TOKEN_KEY, JSON.stringify({ token, member: gradidoID }))
  /** Bibi signed in, with the hour run out. */
  const hourOver = () => {
    signIn()
    setSystemTime(new Date(NOW + 600_000))
  }

  it('keeps the member signed in after the hour, and asks with its token', () => {
    hourOver()
    expect(session.isLoggedIn()).toBe(false)
    expect(session.validToken()).toBeUndefined()
    keepLite(BIBI)
    expect(session.isLoggedIn()).toBe(true)
    expect(session.keepsSignedIn()).toBe(true)
    expect(session.validToken()).toBe('lite_bibi')
  })

  it('asks with the token of the hour while it runs', () => {
    signIn()
    keepLite(BIBI)
    expect(session.validToken()).toBe(tokenOf(BIBI))
  })

  // Bob signed in on this device since: Bibi's long-lived sign-in is not his
  it("is no for another member's long-lived token", () => {
    hourOver()
    keepLite(BOB)
    expect(session.isLoggedIn()).toBe(false)
    expect(session.keepsSignedIn()).toBe(false)
    expect(session.validToken()).toBeUndefined()
  })

  it('is kept for the member as ticked at the sign-in', async () => {
    signIn()
    request.mockResolvedValueOnce({ success: true, value: { startLiteSession: 'lite_new' } })
    await session.updateLiteToken(true)
    expect(JSON.parse(localStorage.getItem(LITE_TOKEN_KEY) ?? '')).toEqual({
      token: 'lite_new',
      member: BIBI,
    })
  })

  // the member is signed in for the hour all the same
  it('is let go where the box stays empty, or the server gives none', async () => {
    signIn()
    keepLite(BIBI)
    await session.updateLiteToken(false)
    expect(request).not.toHaveBeenCalled()
    expect(localStorage.getItem(LITE_TOKEN_KEY)).toBeNull()
    keepLite(BIBI)
    request.mockResolvedValueOnce({ success: false, error: new Error('no') })
    await session.updateLiteToken(true)
    expect(localStorage.getItem(LITE_TOKEN_KEY)).toBeNull()
  })

  it('ends with the sign-out, at the server as well', async () => {
    hourOver()
    keepLite(BIBI)
    await session.logout()
    expect(request).toHaveBeenCalledWith(
      expect.anything(),
      { liteToken: 'lite_bibi' },
      expect.anything(),
      { signingOut: true },
    )
    expect(localStorage.getItem(LITE_TOKEN_KEY)).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })
})
