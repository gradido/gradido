// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import { parse } from 'graphql'
import * as v from 'valibot'
import { location, otherTabStores } from '../../test/browserStub'
import { BIBI, BOB, member, tokenOf } from '../../test/member'

type Options = {
  background: boolean
  url: string
  body: { query: string; variables: object }
  headers: Record<string, string>
  extract: (xhr: object) => unknown
}

// What was sent, in the order it was asked; each is answered when the test says so.
let asked: {
  options: Options
  answer: (body: object | string, token?: string | null) => void
  fail: (error: Error) => void
}[] = []
const send = mock(
  (options: Options) =>
    new Promise((resolve, reject) => {
      asked.push({
        options,
        fail: reject,
        answer: (body, token = null) => {
          try {
            resolve(
              options.extract({
                responseText: typeof body === 'string' ? body : JSON.stringify(body),
                getResponseHeader: (name: string) => (name === 'token' ? token : null),
              }),
            )
          } catch (error) {
            reject(error)
          }
        },
      })
    }),
)
const redraw = mock()
mock.module('mithril', () => ({ default: { request: send, redraw } }))
mock.module('@frontend/config', () => ({
  default: {
    GRAPHQL_URI: 'http://backend/graphql',
    ADMIN_AUTH_URL: 'http://admin/admin/authenticate?token=',
  },
}))

const { request } = await import('./client')
const { session } = await import('@/data/Session')
const { appOutdated } = await import('@/store/appOutdated')

const NOW = 1760000000000
const balance = parse('query ($currency: String) { balance(currency: $currency) }')
const balanceSchema = v.object({ balance: v.nullable(v.number(), 0) })

/** A tab in which `gradidoID` is signed in. */
const signIn = (gradidoID: string) => {
  session.updateToken(tokenOf(gradidoID))
  session.set({ ...session.state, member: member(gradidoID) })
}
// nothing kept: the token store is the session's own, so it is emptied as another tab would
const signedOut = () => otherTabStores(null, null)

beforeEach(() => {
  asked = []
  send.mockClear()
  signedOut()
  sessionStorage.clear()
  appOutdated.value = false
  location.reload.mockClear()
  location.assign.mockClear()
  setSystemTime(new Date(NOW))
})

describe('request', () => {
  it('throws for a variable the document does not declare', async () => {
    await expect(request(balance, { curency: 'GDD' }, balanceSchema)).rejects.toThrow('curency')
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the document with its variables, as the member signed in', () => {
    signIn(BIBI)
    request(balance, { currency: 'GDD' }, balanceSchema, { background: true })
    const { options } = asked[0]
    expect(options.url).toBe('http://backend/graphql')
    expect(options.body.query).toContain('balance(currency: $currency)')
    expect(options.body.variables).toEqual({ currency: 'GDD' })
    expect(options.headers.Authorization).toBe(`Bearer ${tokenOf(BIBI)}`)
    expect(options.background).toBe(true)
  })

  // the long-lived sign-in is used only by what the member does (backend isAuthorized)
  it('says so for a question the member did not ask', () => {
    signIn(BIBI)
    request(balance, {}, balanceSchema, { renewSession: false })
    request(balance, {}, balanceSchema)
    expect(asked[0].options.headers['renew-session']).toBe('false')
    expect(asked[1].options.headers['renew-session']).toBeUndefined()
  })

  it('sends no token where nobody is signed in', () => {
    request(balance, {}, balanceSchema)
    expect(asked[0].options.headers.Authorization).toBe('')
    expect(asked[0].options.background).toBe(false)
  })

  // the sign-in: a token left on the device, of another member maybe, would lend its role
  it('sends no token for a question asked as nobody, and takes the one of its answer', async () => {
    signIn(BOB)
    const signedIn = request(balance, {}, balanceSchema, { anonymous: true })
    expect(asked[0].options.headers.Authorization).toBe('')
    asked[0].answer({ data: { balance: 1 } }, tokenOf(BIBI))
    await signedIn
    expect(session.authToken).toBe(tokenOf(BIBI))
  })

  describe('the answer', () => {
    it('is read through the schema, with its defaults', async () => {
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({ data: { balance: null, more: 1 } })
      expect(await answered).toEqual({ success: true, value: { balance: 0 } })
    })

    it('is a failure where it does not fit the schema', async () => {
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({ data: { balance: 'much' } })
      const result = await answered
      expect(result.success).toBe(false)
      expect(!result.success && result.error.message).toContain('the answer does not fit')
    })

    it('is a failure where none came, none that is JSON, or none of GraphQL', async () => {
      const none = request(balance, {}, balanceSchema)
      asked[0].fail(new Error('no network'))
      expect((await none).success).toBe(false)

      const noJson = request(balance, {}, balanceSchema)
      asked[1].answer('<html>502 Bad Gateway</html>')
      expect((await noJson).success).toBe(false)

      const noGraphql = request(balance, {}, balanceSchema)
      asked[2].answer({ errors: 'broken' })
      expect((await noGraphql).success).toBe(false)
    })

    it('is a failure with every message where the server names errors', async () => {
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({ data: null, errors: [{ message: 'no user' }, { message: 'no balance' }] })
      const result = await answered
      expect(!result.success && result.error.message).toBe('no user\nno balance')
      expect(appOutdated.value).toBe(false)
    })

    it('says the wallet is outdated where the document no longer fits the server', async () => {
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({
        errors: [{ message: 'Cannot query', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }],
      })
      expect((await answered).success).toBe(false)
      expect(appOutdated.value).toBe(true)
    })

    it('draws the bar that says so, also for a question asked in the background', async () => {
      redraw.mockClear()
      const answered = request(balance, {}, balanceSchema, { background: true })
      asked[0].answer({
        errors: [{ message: 'Cannot query', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }],
      })
      await answered
      expect(redraw).toHaveBeenCalled()
    })

    it('ends the session where its certificate was revoked', async () => {
      signIn(BIBI)
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({ errors: [{ message: '403.13 - Client certificate revoked' }] }, 'a-token')
      expect((await answered).success).toBe(false)
      // the server is not asked again: it would answer with the same
      expect(asked).toHaveLength(1)
      expect(session.authToken).toBeUndefined()
      expect(session.state.member).toBeNull()
      expect(location.assign).toHaveBeenCalledWith('/login')
      // said by the sign-in page, loaded anew
      expect(sessionStorage.getItem('gradido-toast-after-reload')).toBe(
        JSON.stringify('The session was closed for security reasons.'),
      )
    })

    it('leaves the end to the sign-out where its own question finds the certificate revoked', async () => {
      signIn(BIBI)
      const signingOut = session.logout()
      asked[0].answer({ errors: [{ message: '403.13 - Client certificate revoked' }] })
      await signingOut
      expect(session.authToken).toBeUndefined()
      expect(session.state.member).toBeNull()
      expect(location.assign.mock.calls).toEqual([['/login']])
      expect(sessionStorage.getItem('gradido-toast-after-reload')).toBeNull()
    })

    it('ends the session also where the tab cannot keep the sentence for the sign-in', async () => {
      const said = spyOn(console, 'error').mockImplementation(() => undefined)
      const kept = spyOn(sessionStorage, 'setItem').mockImplementation(() => {
        throw new Error('no storage')
      })
      signIn(BIBI)
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer({ errors: [{ message: '403.13 - Client certificate revoked' }] })
      expect((await answered).success).toBe(false)
      kept.mockRestore()
      expect(session.authToken).toBeUndefined()
      expect(location.assign).toHaveBeenCalledWith('/login')
      expect(said).toHaveBeenCalledTimes(1)
      said.mockRestore()
    })

    it('leaves the session of the next member alone where the certificate of the one before was revoked', async () => {
      signIn(BIBI)
      const answered = request(balance, {}, balanceSchema)
      signIn(BOB)
      asked[0].answer({ errors: [{ message: '403.13 - Client certificate revoked' }] }, null)
      expect((await answered).success).toBe(false)
      expect(session.state.member?.gradidoID).toBe(BOB)
      expect(session.authToken).toBe(tokenOf(BOB))
    })
  })

  // "Angemeldet bleiben": a question sent in the last seconds of the hour may arrive after them --
  // the server has ended the hour while this device still counts it
  describe('where the server has ended the hour already', () => {
    const REVOKED = { errors: [{ message: '403.13 - Client certificate revoked' }] }
    const keepLite = () =>
      localStorage.setItem(
        'gradido-lite-token',
        JSON.stringify({ token: 'lite_bibi', member: BIBI }),
      )
    // the question asked again, after the answer to the first one
    const askedAgain = async () => {
      for (let turn = 0; turn < 20 && asked.length < 2; turn++) {
        await Promise.resolve()
      }
      return asked[1]
    }

    it('signs nobody out, and asks again with the long-lived sign-in', async () => {
      signIn(BIBI)
      keepLite()
      const answered = request(balance, {}, balanceSchema)
      expect(asked[0].options.headers.Authorization).toBe(`Bearer ${tokenOf(BIBI)}`)
      asked[0].answer(REVOKED)
      const again = await askedAgain()
      expect(again.options.headers.Authorization).toBe('Bearer lite_bibi')
      again.answer({ data: { balance: 7 } })
      expect(await answered).toEqual({ success: true, value: { balance: 7 } })
      expect(session.state.member?.gradidoID).toBe(BIBI)
      expect(location.assign).not.toHaveBeenCalled()
    })

    it('signs out where the long-lived sign-in is refused as well', async () => {
      signIn(BIBI)
      keepLite()
      const answered = request(balance, {}, balanceSchema)
      asked[0].answer(REVOKED)
      ;(await askedAgain()).answer(REVOKED)
      expect((await answered).success).toBe(false)
      expect(asked).toHaveLength(2)
      expect(session.state.member).toBeNull()
      expect(location.assign).toHaveBeenCalledWith('/login')
    })
  })

  describe('the token of the answer', () => {
    const renewed = tokenOf(BIBI, { iat: 2 })

    it('is taken with the time it came, for the member who asked and is still signed in', async () => {
      signIn(BIBI)
      const answered = request(balance, {}, balanceSchema)
      setSystemTime(new Date(NOW + 1000))
      asked[0].answer({ data: { balance: 1 } }, renewed)
      await answered
      expect(session.authToken).toBe(renewed)
      // its ten minutes less the second it was issued after the first, from when it came
      expect(session.getFullAuthTokenValidSecondsLeft()).toBe(598)
      expect(location.reload).not.toHaveBeenCalled()
    })

    // the chat's beat, a panel: a tab left open would never be signed out
    it('is not taken for a question the member did not ask', async () => {
      signIn(BIBI)
      const answered = request(balance, {}, balanceSchema, { renewSession: false })
      asked[0].answer({ data: { balance: 1 } }, renewed)
      await answered
      expect(session.authToken).toBe(tokenOf(BIBI))
    })

    // a sign-in: nobody asked, and whether the session may be renewed is no question
    it('is taken where nobody was signed in when the question was asked', async () => {
      const answered = request(balance, {}, balanceSchema, { renewSession: false })
      asked[0].answer({ data: { balance: 1 } }, tokenOf(BIBI))
      await answered
      expect(session.authToken).toBe(tokenOf(BIBI))
      expect(session.getFullAuthTokenValidSecondsLeft()).toBe(600)
      expect(location.reload).not.toHaveBeenCalled()
      expect(location.assign).not.toHaveBeenCalled()
    })

    // /authenticate: a token lies there, nobody is signed in with it yet, and the server is
    // asked whose it is. Another tab signs Bob in meanwhile.
    it('is not taken where nobody was signed in, and another token came meanwhile', async () => {
      session.updateToken(tokenOf(BIBI))
      const verified = request(balance, {}, balanceSchema)
      otherTabStores('auth-token', JSON.stringify({ token: tokenOf(BOB), at: NOW }))
      asked[0].answer({ data: { balance: 1 } }, renewed)
      await verified
      expect(session.authToken).toBe(tokenOf(BOB))
    })

    // A question of the sign-in page, answered after the sign-in: it carries no token, and
    // must not take away the one just received.
    it('leaves the token alone where the answer carries none', async () => {
      const ofTheSignInPage = request(balance, {}, balanceSchema)
      signIn(BIBI)
      asked[0].answer({ data: { balance: 1 } })
      await ofTheSignInPage
      expect(session.authToken).toBe(tokenOf(BIBI))
      expect(location.assign).not.toHaveBeenCalled()
    })

    it("is not taken where the session ended meanwhile, or is somebody else's", async () => {
      signIn(BIBI)
      const afterSignOut = request(balance, {}, balanceSchema)
      signedOut()
      asked[0].answer({ data: { balance: 1 } }, renewed)
      await afterSignOut
      expect(session.authToken).toBeUndefined()

      signIn(BIBI)
      const afterBobSignedIn = request(balance, {}, balanceSchema)
      signedOut()
      signIn(BOB)
      asked[1].answer({ data: { balance: 1 } }, renewed)
      await afterBobSignedIn
      expect(session.authToken).toBe(tokenOf(BOB))
    })

    // the server and the wallet no longer fit
    it('fails a sign-in where it cannot be read or names no gradido ID', async () => {
      const signingIn = request(balance, {}, balanceSchema)
      asked[0].answer({ data: { balance: 1 } }, 'header.%%%.signature')
      expect(await signingIn).toEqual({
        success: false,
        error: new Error('the server sent a token the wallet cannot read'),
      })
      expect(session.authToken).toBeUndefined()
      expect(sessionStorage.getItem('gradido-toast-after-reload')).toBeNull()
    })

    it('ends a session that runs where it cannot be read, and says so at the sign-in', async () => {
      signIn(BIBI)
      const renewing = request(balance, {}, balanceSchema)
      asked[0].answer({ data: { balance: 1 } }, tokenOf('dlt-connector'))
      expect((await renewing).success).toBe(false)
      // ended here only: asking the server would bring back a token as unreadable
      expect(asked).toHaveLength(1)
      expect(session.authToken).toBeUndefined()
      expect(session.state.member).toBeNull()
      expect(location.assign).toHaveBeenCalledWith('/login')
      expect(sessionStorage.getItem('gradido-toast-after-reload')).toBe(
        JSON.stringify('Your session could not be renewed. Please log in again.'),
      )
    })

    // the other tab wrote it, and this tab is not told yet: the storage event comes later
    it("takes no renewal over another member's token this tab has not heard of yet", async () => {
      signIn(BIBI)
      const renewing = request(balance, {}, balanceSchema)
      localStorage.setItem('auth-token', JSON.stringify({ token: tokenOf(BOB), at: NOW }))
      asked[0].answer({ data: { balance: 1 } }, tokenOf(BIBI, { iat: 2 }))
      expect((await renewing).success).toBe(false)
      expect(JSON.parse(localStorage.getItem('auth-token') ?? 'null').token).toBe(tokenOf(BOB))
    })

    it('takes no answer of /authenticate over a token another tab wrote meanwhile', async () => {
      session.updateToken(tokenOf(BIBI))
      const verifying = request(balance, {}, balanceSchema)
      localStorage.setItem('auth-token', JSON.stringify({ token: tokenOf(BOB), at: NOW }))
      asked[0].answer({ data: { balance: 1 } }, tokenOf(BIBI, { iat: 2 }))
      await verifying
      expect(JSON.parse(localStorage.getItem('auth-token') ?? 'null').token).toBe(tokenOf(BOB))
    })

    it('keeps a session renewed meanwhile where the answer to an older question cannot be read', async () => {
      signIn(BIBI)
      const first = request(balance, {}, balanceSchema)
      const second = request(balance, {}, balanceSchema)
      // the second is answered first, with a token the wallet reads
      asked[1].answer({ data: { balance: 1 } }, renewed)
      await second
      asked[0].answer({ data: { balance: 1 } }, tokenOf('dlt-connector'))
      expect(await first).toEqual({
        success: false,
        error: new Error('the server sent a token the wallet cannot read'),
      })
      expect(session.authToken).toBe(renewed)
      expect(session.state.member?.gradidoID).toBe(BIBI)
      expect(location.assign).not.toHaveBeenCalled()
      expect(sessionStorage.getItem('gradido-toast-after-reload')).toBeNull()
    })
  })
})
