import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { keepSignedIn } from '@test/keptSignedIn'
import { Observable } from '@apollo/client/utilities'
import CONFIG from '../config'

vi.mock('@vue/apollo-composable')
vi.mock('@/store/store')
vi.mock('../routes/router')
vi.mock('../i18n')
vi.mock('@apollo/client/core')
vi.mock('@apollo/client/link/error')

describe('apolloProvider', () => {
  let createHttpLink,
    ApolloLink,
    ApolloClient,
    InMemoryCache,
    provideApolloClient,
    onError,
    store,
    router,
    i18n

  beforeEach(async () => {
    vi.resetModules()
    vi.clearAllMocks()

    // Import and re-mock all dependencies for each test
    const apolloCore = await import('@apollo/client/core')
    createHttpLink = vi.fn(() => ({ uri: CONFIG.GRAPHQL_URI }))
    ApolloLink = vi.fn((callback) => {
      return {
        concat: vi.fn(),
        request: callback,
      }
    })
    // The chain is assembled with ApolloLink.from, so the mock needs the static too.
    ApolloLink.from = vi.fn((links) => ({ links }))
    ApolloClient = vi.fn()
    InMemoryCache = vi.fn()

    vi.mocked(apolloCore).createHttpLink = createHttpLink
    vi.mocked(apolloCore).ApolloLink = ApolloLink
    vi.mocked(apolloCore).ApolloClient = ApolloClient
    vi.mocked(apolloCore).InMemoryCache = InMemoryCache

    const errorLinkModule = await import('@apollo/client/link/error')
    onError = vi.fn((handler) => ({ handler }))
    vi.mocked(errorLinkModule).onError = onError

    const apolloComposable = await import('@vue/apollo-composable')
    provideApolloClient = vi.fn()
    vi.mocked(apolloComposable).provideApolloClient = provideApolloClient

    const storeModule = await import('@/store/store')
    store = {
      token: 'some-token',
      gradidoID: 'member-a',
      communityUuid: 'community-a',
      logout: vi.fn(),
      setToken: vi.fn(),
    }
    vi.mocked(storeModule).store = store

    const routerModule = await import('../routes/router')
    router = {
      push: vi.fn(),
      currentRoute: { path: '/overview' },
    }
    vi.mocked(routerModule).default = router

    const i18nModule = await import('../i18n')
    i18n = {
      global: {
        t: vi.fn((t) => t),
      },
    }
    vi.mocked(i18nModule).default = i18n

    await import('./apolloProvider')
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('calls the createHttpLink with correct URI', () => {
    expect(createHttpLink).toHaveBeenCalledWith({ uri: CONFIG.GRAPHQL_URI })
  })

  it('calls the ApolloLink', () => {
    expect(ApolloLink).toHaveBeenCalled()
  })

  it('calls the ApolloClient', () => {
    expect(ApolloClient).toHaveBeenCalled()
  })

  it('calls provideApolloClient', () => {
    expect(provideApolloClient).toHaveBeenCalled()
  })

  describe('ApolloLink', () => {
    let authLink

    beforeEach(() => {
      authLink = ApolloLink.mock.calls[0][0]
    })

    it('sets authorization header with token when token exists', () => {
      const setContextMock = vi.fn()
      const getContextMock = vi.fn().mockReturnValue({})
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn().mockReturnValue({}),
      })

      const result = authLink(
        { setContext: setContextMock, getContext: getContextMock },
        forwardMock,
      )

      expect(setContextMock).toHaveBeenCalledWith(
        // beside the member the question goes out for (passwordLink)
        expect.objectContaining({
          headers: {
            Authorization: 'Bearer some-token',
            clientTimezoneOffset: expect.any(Number),
          },
        }),
      )

      expect(forwardMock).toHaveBeenCalled()
    })

    it('sets empty authorization header when no token exists', () => {
      store.token = null
      const setContextMock = vi.fn()
      const getContextMock = vi.fn().mockReturnValue({})
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn().mockReturnValue({}),
      })

      authLink({ setContext: setContextMock, getContext: getContextMock }, forwardMock)

      expect(setContextMock).toHaveBeenCalledWith(
        // beside the member the question goes out for (passwordLink)
        expect.objectContaining({
          headers: {
            Authorization: '',
            clientTimezoneOffset: expect.any(Number),
          },
        }),
      )
    })

    // The sign-in, a new account, a forgotten password: a token left on the device, of another
    // member maybe, would lend its role to the answer.
    it('sends no token for a question asked as nobody', () => {
      const setContextMock = vi.fn()
      const getContextMock = vi.fn().mockReturnValue({ anonymous: true })
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn().mockReturnValue({}),
      })

      authLink({ setContext: setContextMock, getContext: getContextMock }, forwardMock)

      expect(setContextMock).toHaveBeenCalledWith(
        // beside the member the question goes out for (passwordLink)
        expect.objectContaining({
          headers: {
            Authorization: '',
            clientTimezoneOffset: expect.any(Number),
          },
        }),
      )
    })

    it('handles 403.13 error correctly', () => {
      const setContextMock = vi.fn()
      const getContextMock = vi.fn().mockReturnValue({})
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn((callback) =>
          callback({ errors: [{ message: '403.13 - Client certificate revoked' }] }),
        ),
      })

      authLink({ setContext: setContextMock, getContext: getContextMock }, forwardMock)

      expect(store.logout).toHaveBeenCalledWith(null)
      expect(router.push).toHaveBeenCalledWith('/login')
    })

    it('sets the new token in the store when apollo response has new token', () => {
      const setContextMock = vi.fn()
      const getContextMock = vi.fn().mockReturnValue({
        response: {
          headers: {
            get: vi.fn(() => 'new-token'),
          },
        },
      })
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn((callback) => callback({})),
      })

      authLink({ setContext: setContextMock, getContext: getContextMock }, forwardMock)

      expect(store.setToken).toHaveBeenCalledWith('new-token')
    })

    /**
     * Every answer carries a fresh token, and taking it moves the idle logout on. A question the
     * member did not cause -- the chat's beat, a list asked again because a message arrived --
     * says `renewSession: false`, and the session clock stays: otherwise a tab left open would
     * never be signed out. The test above is the Gegenprobe: without the flag it IS taken.
     */
    it('leaves the token as it is for a question that renews no session', () => {
      const getContextMock = vi.fn().mockReturnValue({
        renewSession: false,
        response: {
          headers: {
            get: vi.fn(() => 'new-token'),
          },
        },
      })
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn((callback) => callback({})),
      })

      authLink({ setContext: vi.fn(), getContext: getContextMock }, forwardMock)

      expect(store.setToken).not.toHaveBeenCalled()
    })

    // Only `false` holds the clock: a context that says nothing about it renews as ever.
    it('takes the token where the context says nothing about the session', () => {
      const getContextMock = vi.fn().mockReturnValue({
        renewSession: undefined,
        response: { headers: { get: vi.fn(() => 'new-token') } },
      })
      const forwardMock = vi.fn().mockReturnValue({
        map: vi.fn((callback) => callback({})),
      })

      authLink({ setContext: vi.fn(), getContext: getContextMock }, forwardMock)

      expect(store.setToken).toHaveBeenCalledWith('new-token')
    })

    /**
     * ⛔ An answer renews the session it was asked in, and no other. A question may still be
     * under way when its session ends, and its answer carries a fresh token of the session that
     * is over. The test "sets the new token in the store" above is the Gegenprobe: while the member
     * who asked stands in the store, the token IS taken.
     */
    describe('an answer that comes when its session is over', () => {
      let answer

      // The question goes out now; its answer comes when the test says so.
      const ask = (context = {}) => {
        const getContextMock = vi.fn().mockReturnValue({
          ...context,
          response: { headers: { get: vi.fn(() => 'new-token') } },
        })
        const forwardMock = vi.fn().mockReturnValue({
          map: vi.fn((callback) => {
            answer = callback
          }),
        })
        authLink({ setContext: vi.fn(), getContext: getContextMock }, forwardMock)
      }

      it('takes the token where the member who asked is still the one signed in', () => {
        ask()

        answer({ data: { transactionList: {} } })

        expect(store.setToken).toHaveBeenCalledWith('new-token')
      })

      it('leaves the store alone where the member signed out meanwhile', () => {
        ask()
        store.token = null
        store.gradidoID = null

        answer({ data: { createTransactionLink: {} } })

        expect(store.setToken).not.toHaveBeenCalled()
      })

      it('leaves the store alone where somebody else signed in meanwhile', () => {
        ask()
        store.token = 'the-token-of-member-b'
        store.gradidoID = 'member-b'

        answer({ data: { createTransactionLink: {} } })

        expect(store.setToken).not.toHaveBeenCalled()
      })

      // A member is named by the pair: the id alone is unique within one community only.
      it('leaves the store alone where a member of the same id from another community signed in', () => {
        ask()
        store.token = 'the-token-of-the-other-member'
        store.communityUuid = 'community-b'

        answer({ data: { createTransactionLink: {} } })

        expect(store.setToken).not.toHaveBeenCalled()
      })

      // Signed out, and the same member signed in again: the answer is theirs either way.
      it('takes the token where the same member signed in again', () => {
        ask()
        store.token = 'a-later-token-of-member-a'

        answer({ data: { createTransactionLink: {} } })

        expect(store.setToken).toHaveBeenCalledWith('new-token')
      })

      describe('to a sign-in', () => {
        it('is taken in a wallet nobody is signed in to', () => {
          store.token = null
          store.gradidoID = null
          ask()

          answer({ data: { login: { gradidoID: 'member-b' } } })

          expect(store.setToken).toHaveBeenCalledWith('new-token')
        })

        // Signing in over an open session: the form is asked as the member before.
        it('is taken over the session of the member before', () => {
          ask()

          answer({ data: { login: { gradidoID: 'member-b' } } })

          expect(store.setToken).toHaveBeenCalledWith('new-token')
        })

        // The session before ended while the form was under way: the sign-in still counts.
        it('is taken whatever became of the session it was asked in', () => {
          ask()
          store.token = null
          store.gradidoID = null

          answer({ data: { login: { gradidoID: 'member-b' } } })

          expect(store.setToken).toHaveBeenCalledWith('new-token')
        })

        // The password window signs in again the member who asked: where somebody else signed in
        // before its answer came, the answer is not theirs (coderabbit on #4354)
        it('from the password window is taken for the member who asked only', () => {
          ask({ confirmsPassword: true })
          store.token = 'the-token-of-member-b'
          store.gradidoID = 'member-b'

          answer({ data: { login: { gradidoID: 'member-a' } } })

          expect(store.setToken).not.toHaveBeenCalled()
        })

        it('from the password window is taken while the member who asked is signed in', () => {
          ask({ confirmsPassword: true })

          answer({ data: { login: { gradidoID: 'member-a' } } })

          expect(store.setToken).toHaveBeenCalledWith('new-token')
        })

        it('is no sign-in where the server refused it', () => {
          ask()
          store.token = null
          store.gradidoID = null

          answer({ data: null, errors: [{ message: 'No user with this credentials' }] })

          expect(store.setToken).not.toHaveBeenCalled()
        })
      })
    })
  })

  // "Angemeldet bleiben": which token a question goes with, and what it says of itself
  describe('the long-lived sign-in of the device', () => {
    let authLink
    const headersOf = (context = {}) => {
      const setContext = vi.fn()
      authLink(
        { setContext, getContext: () => context },
        vi.fn(() => ({ map: () => ({}) })),
      )
      return setContext.mock.calls[0][0].headers
    }

    beforeEach(() => {
      authLink = ApolloLink.mock.calls[0][0]
      keepSignedIn('member-a', 'lite_a')
    })
    afterEach(() => window.localStorage.clear())

    // passwordLink asks whom a question went out for: noted as it goes, kept as it goes again
    it('notes the member a question goes out for, and keeps it where the question goes again', () => {
      const sentFor = (context) => {
        const setContext = vi.fn()
        authLink(
          { setContext, getContext: () => context },
          vi.fn(() => ({ map: () => ({}) })),
        )
        return setContext.mock.calls[0][0].sentFor
      }
      expect(sentFor({})).toEqual({ member: 'member-a', community: 'community-a' })
      store.gradidoID = 'member-b'
      expect(sentFor({ sentFor: { member: 'member-a', community: 'community-a' } })).toEqual({
        member: 'member-a',
        community: 'community-a',
      })
    })

    it('is not used while the session of the hour runs', () => {
      store.tokenTime = Math.floor(Date.now() / 1000) + 600
      expect(headersOf().Authorization).toBe('Bearer some-token')
    })

    it('carries the questions after the hour', () => {
      store.tokenTime = 1
      expect(headersOf().Authorization).toBe('Bearer lite_a')
    })

    it("is not used for another member's questions", () => {
      store.tokenTime = 1
      store.gradidoID = 'member-b'
      expect(headersOf().Authorization).toBe('Bearer some-token')
    })

    // the server extends the long-lived sign-in only for what the member does
    it('is told when a question is none the member asked', () => {
      expect(headersOf({ renewSession: false })['renew-session']).toBe('false')
      expect(headersOf()['renew-session']).toBeUndefined()
    })

    // A question sent in the last seconds of the hour may arrive after them: the server has ended
    // the hour while this device still counts it.
    describe('where the server has ended the hour already', () => {
      const REVOKED = '403.13 - Client certificate revoked'
      // runs the link with `context` and `answer`, and returns what it set in the context
      const askedWith = (context, answer) => {
        const setContext = vi.fn()
        authLink(
          { setContext, getContext: () => context },
          vi.fn(() => ({ map: (callback) => callback(answer) })),
        )
        return setContext
      }

      beforeEach(() => {
        store.tokenTime = Math.floor(Date.now() / 1000) + 600
      })

      it('signs nobody out, and has the question asked again', () => {
        const setContext = askedWith({}, { errors: [{ message: REVOKED }] })
        expect(setContext).toHaveBeenCalledWith({ hourOver: true })
        expect(store.logout).not.toHaveBeenCalled()
        expect(router.push).not.toHaveBeenCalled()
      })

      it('asks again with the long-lived sign-in', () => {
        expect(headersOf({ hourOver: true }).Authorization).toBe('Bearer lite_a')
      })

      it('signs out where the long-lived sign-in is refused as well', () => {
        askedWith({ hourOver: true }, { errors: [{ message: REVOKED }] })
        expect(store.logout).toHaveBeenCalledWith(null)
      })

      it('signs out where the device keeps nobody signed in', () => {
        window.localStorage.clear()
        askedWith({}, { errors: [{ message: REVOKED }] })
        expect(store.logout).toHaveBeenCalledWith(null)
      })
    })
  })

  describe('the link that asks again after the hour', () => {
    let handler
    beforeEach(() => {
      handler = onError.mock.calls[2][0]
    })

    it('asks once more where the server ended the hour already', () => {
      const context = { hourOver: true }
      const operation = {
        getContext: () => context,
        setContext: vi.fn((next) => Object.assign(context, next)),
      }
      const forward = vi.fn(() => 'asked again')
      expect(handler({ operation, forward })).toBe('asked again')
      expect(forward).toHaveBeenCalledWith(operation)
      expect(handler({ operation, forward })).toBeUndefined()
      expect(forward).toHaveBeenCalledTimes(1)
    })

    it('leaves every other answer alone', () => {
      const forward = vi.fn()
      expect(handler({ operation: { getContext: () => ({}) }, forward })).toBeUndefined()
      expect(forward).not.toHaveBeenCalled()
    })
  })

  describe('the password link', () => {
    const REFUSAL = '403.14 - Password confirmation required'
    let handler, confirmation

    // runs the handler as Apollo does, and resolves with what the chain answers in the end
    const run = (operation, forward) => {
      const response = { errors: [{ message: REFUSAL }] }
      const result = handler({ graphQLErrors: response.errors, operation, forward, response })
      return {
        result,
        answered: result && new Promise((resolve) => result.subscribe({ next: resolve })),
      }
    }

    beforeEach(async () => {
      handler = onError.mock.calls[1][0]
      confirmation = await import('@/composables/usePasswordConfirmation')
    })
    afterEach(() => {
      if (confirmation.passwordWindowOpen.value) confirmation.settlePasswordWindow(false)
    })

    it('asks for the password, and asks the question again once it is confirmed', async () => {
      const operation = { getContext: () => ({}), setContext: vi.fn() }
      const forward = vi.fn(() => Observable.of({ data: { sent: true } }))
      const { answered } = run(operation, forward)

      expect(confirmation.passwordWindowOpen.value).toBe(true)
      expect(forward).not.toHaveBeenCalled()
      confirmation.settlePasswordWindow(true)

      await expect(answered).resolves.toEqual({ data: { sent: true } })
      expect(forward).toHaveBeenCalledWith(operation)
    })

    // A question sent at the hour's end went again with the long-lived sign-in (`hourOver`),
    // which asked for the password: confirmed, it goes with the new hour, not refused once more.
    it("asks the question again with the new hour, also where it went at the hour's end", async () => {
      const context = { hourOver: true, askedAgain: true }
      const operation = {
        getContext: () => context,
        setContext: vi.fn((next) => Object.assign(context, next)),
      }
      const forward = vi.fn(() => Observable.of({ data: { sent: true } }))
      const { answered } = run(operation, forward)
      confirmation.settlePasswordWindow(true)

      await expect(answered).resolves.toEqual({ data: { sent: true } })
      expect(context.hourOver).toBe(false)
      expect(forward).toHaveBeenCalledWith(operation)
    })

    // signed out while the window was open, and somebody else signed in and typed their
    // password: the question was the first member's, and does not go with the next one's token
    it('lets the question go for the member it was asked for only', async () => {
      const operation = { getContext: () => ({}), setContext: vi.fn() }
      const forward = vi.fn()
      const { answered } = run(operation, forward)
      store.gradidoID = 'member-b'
      confirmation.settlePasswordWindow(true)

      await expect(answered).resolves.toEqual({ errors: [{ message: 'lite.not-confirmed' }] })
      expect(forward).not.toHaveBeenCalled()
    })

    // the member changed while the question was under way: the window asks the next one, whose
    // password must not let the first one's question go
    it('goes by the member the question went out for, not by whoever is signed in', async () => {
      const context = { sentFor: { member: 'member-a', community: 'community-a' } }
      const operation = { getContext: () => context, setContext: vi.fn() }
      const forward = vi.fn()
      store.gradidoID = 'member-b'
      const { answered } = run(operation, forward)
      confirmation.settlePasswordWindow(true)

      await expect(answered).resolves.toEqual({ errors: [{ message: 'lite.not-confirmed' }] })
      expect(forward).not.toHaveBeenCalled()
    })

    it('answers with the refusal in words where the member does not confirm', async () => {
      const forward = vi.fn()
      const { answered } = run({ getContext: () => ({}) }, forward)
      confirmation.settlePasswordWindow(false)

      await expect(answered).resolves.toEqual({ errors: [{ message: 'lite.not-confirmed' }] })
      expect(forward).not.toHaveBeenCalled()
    })

    // the chat's beat after the hour: no window nobody expects
    it('opens no window for a question the member did not ask', () => {
      const { result } = run({ getContext: () => ({ renewSession: false }) }, vi.fn())
      expect(result).toBeUndefined()
      expect(confirmation.passwordWindowOpen.value).toBe(false)
    })

    // the settings menu's line on the thank-you card: the member came for the settings
    it('opens no window for a question a page asks by itself', () => {
      const { result } = run({ getContext: () => ({ passwordWindow: false }) }, vi.fn())
      expect(result).toBeUndefined()
      expect(confirmation.passwordWindowOpen.value).toBe(false)
    })

    it('leaves every other failure alone', () => {
      const result = handler({
        graphQLErrors: [{ message: '401 Unauthorized' }],
        operation: { getContext: () => ({}) },
        forward: vi.fn(),
        response: {},
      })
      expect(result).toBeUndefined()
      expect(confirmation.passwordWindowOpen.value).toBe(false)
    })
  })

  // Without this the wiring is untested: the checks above only prove that onError was
  // called, not what its handler does. Here the handler is taken out of the mock and run,
  // which is the only place the two halves -- the rule and the flag -- are seen together.
  describe('the outdated-app link', () => {
    let handler, appOutdated

    beforeEach(async () => {
      handler = onError.mock.calls[0][0]
      const outdatedModule = await import('@/composables/useAppOutdated')
      outdatedModule.resetAppOutdated()
      appOutdated = outdatedModule.useAppOutdated().appOutdated
    })

    it('raises the flag on a validation failure', () => {
      handler({ graphQLErrors: [{ extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] })

      expect(appOutdated.value).toBe(true)
    })

    it('raises the flag when the failure arrives as a network error', () => {
      handler({
        networkError: {
          result: { errors: [{ extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] },
        },
      })

      expect(appOutdated.value).toBe(true)
    })

    // Reloading does not help against an expired session or a rejected amount, and a bar
    // that says otherwise sends people down the wrong path.
    it('leaves the flag down for every other failure', () => {
      handler({ graphQLErrors: [{ extensions: { code: 'UNAUTHENTICATED' } }] })
      handler({ networkError: { message: 'offline' } })

      expect(appOutdated.value).toBe(false)
    })
  })
})
