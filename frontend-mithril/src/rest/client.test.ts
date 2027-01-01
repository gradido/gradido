import { beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import * as v from 'valibot'
import { location, otherTabStores } from '../../test/browserStub'
import { BIBI, BOB, member, tokenOf } from '../../test/member'

const redraw = mock()
mock.module('mithril', () => ({ default: { redraw } }))
mock.module('@frontend/config', () => ({
  default: {
    GRAPHQL_URI: 'http://backend/graphql',
    ADMIN_AUTH_URL: 'http://admin/admin/authenticate?token=',
  },
}))

const { restRequest } = await import('./client')
const { TokenRefused } = await import('./TokenRefused')
const { session } = await import('@/data/Session')
const { passwordConfirmation } = await import('@/store/passwordConfirmation')

const NOW = 1760000000000
const schema = v.object({ balance: v.pipe(v.string(), v.transform(Number)) })
const answered = (data: unknown, status = 200, error: { value: unknown } | null = null) =>
  Promise.resolve({ data, error, status })

/** A tab in which `gradidoID` is signed in. */
const signIn = (gradidoID: string) => {
  session.updateToken(tokenOf(gradidoID))
  session.set({ ...session.state, member: member(gradidoID) })
}

beforeEach(() => {
  otherTabStores(null, null)
  sessionStorage.clear()
  redraw.mockClear()
  location.assign.mockClear()
  setSystemTime(new Date(NOW))
})

describe('restRequest', () => {
  it('reads the answer through the schema, and redraws', async () => {
    expect(await restRequest(() => answered({ balance: '12.5' }), schema)).toEqual({
      success: true,
      value: { balance: 12.5 },
    })
    expect(redraw).toHaveBeenCalledTimes(1)
  })

  it('redraws once the result is ready, not once the answer is here', async () => {
    const redrawsWhileReading: number[] = []
    const read = v.pipe(
      schema,
      v.check(() => redrawsWhileReading.push(redraw.mock.calls.length) > 0),
    )
    await restRequest(() => answered({ balance: '1' }), read)
    expect(redrawsWhileReading).toEqual([0])
    expect(redraw).toHaveBeenCalledTimes(1)
  })

  it('draws nothing for a question asked in the background', async () => {
    await restRequest(() => answered({ balance: '1' }), schema, { background: true })
    expect(redraw).not.toHaveBeenCalled()
  })

  it("returns a refusal as a failure with the route's text, a server's failure with its status", async () => {
    const refused = await restRequest(() => answered(null, 404, { value: 'unknown code' }), schema)
    expect(refused).toEqual({ success: false, error: new Error('unknown code') })
    const invalid = await restRequest(
      () => answered(null, 422, { value: { type: 'validation' } }),
      schema,
    )
    expect(invalid).toEqual({ success: false, error: new Error('the server answered 422') })
    const failed = await restRequest(
      () => answered(null, 500, { value: 'Internal Server Error' }),
      schema,
    )
    expect(failed).toEqual({ success: false, error: new Error('the server answered 500') })
  })

  it('ends the session where the server takes its token for none', async () => {
    signIn(BIBI)
    await restRequest(() => answered(null, 401, { value: 'Unauthorized' }), schema)
    expect(session.member).toBeNull()
    expect(localStorage.getItem('auth-token')).toBeNull()
    expect(location.assign).toHaveBeenCalledWith('/login')
  })

  it('sends the token of the member signed in, and none where nobody is', async () => {
    const call = mock((_headers: unknown) => answered({ balance: '1' }))
    await restRequest(call, schema)
    signIn(BIBI)
    await restRequest(call, schema)
    expect(call.mock.calls).toEqual([[{}], [{ authorization: `Bearer ${tokenOf(BIBI)}` }]])
  })

  it('asks as nobody where told to, and takes the token the answer brings', async () => {
    signIn(BIBI)
    const renewed = tokenOf(BIBI, { iat: 2 })
    const call = mock((_headers: unknown) =>
      Promise.resolve({
        data: { balance: '1' },
        error: null,
        status: 200,
        response: new Response(null, { headers: { token: renewed } }),
      }),
    )
    await restRequest(call, schema, { anonymous: true })
    expect(call.mock.calls).toEqual([[{}]])
    expect(session.validToken()).toBe(renewed)
  })

  it('asks with the token given, and opens no sign-in where the server refuses it', async () => {
    session.updateToken(tokenOf(BOB))
    const call = mock((_headers: unknown) => answered(null, 401, { value: 'Unauthorized' }))
    const answer = await restRequest(call, schema, { token: tokenOf(BOB) })
    expect(call.mock.calls).toEqual([[{ authorization: `Bearer ${tokenOf(BOB)}` }]])
    expect(!answer.success && answer.error).toBeInstanceOf(TokenRefused)
    expect(location.assign).not.toHaveBeenCalled()
  })

  it('leaves the end to the sign-out where its own question is refused', async () => {
    signIn(BIBI)
    const fetched = spyOn(globalThis, 'fetch').mockImplementation(
      Object.assign(async () => new Response('Unauthorized', { status: 401 }), {
        preconnect: () => undefined,
      }),
    )
    await session.logout()
    expect(fetched).toHaveBeenCalledTimes(1)
    expect(String(fetched.mock.calls[0][0])).toBe('http://backend/api/logout')
    fetched.mockRestore()
    expect(localStorage.getItem('auth-token')).toBeNull()
    expect(location.assign.mock.calls).toEqual([['/login']])
    expect(sessionStorage.getItem('gradido-toast-after-reload')).toBeNull()
  })

  it('keeps the session where the token was renewed in another tab before the answer came', async () => {
    signIn(BIBI)
    await restRequest(() => {
      otherTabStores('auth-token', JSON.stringify({ token: tokenOf(BIBI, { iat: 2 }), at: NOW }))
      return answered(null, 440, { value: 'Authorization Timeout' })
    }, schema)
    expect(session.member?.gradidoID).toBe(BIBI)
    expect(location.assign).not.toHaveBeenCalled()
  })

  it('keeps the session where the server denies a right, or fails', async () => {
    signIn(BIBI)
    await restRequest(() => answered(null, 403, { value: 'Forbidden' }), schema)
    await restRequest(() => answered(null, 500, { value: 'Internal Server Error' }), schema)
    await restRequest(() => Promise.reject(new TypeError('fetch failed')), schema)
    expect(session.member?.gradidoID).toBe(BIBI)
    expect(location.assign).not.toHaveBeenCalled()
  })

  it('returns an answer that does not fit as a failure', async () => {
    const answer = await restRequest(() => answered({ balance: 12 }), schema)
    expect(answer.success).toBe(false)
  })

  it('returns no network as a failure, and redraws all the same', async () => {
    const answer = await restRequest(() => Promise.reject(new TypeError('fetch failed')), schema)
    expect(answer).toEqual({ success: false, error: new Error('TypeError: fetch failed') })
    expect(redraw).toHaveBeenCalledTimes(1)
  })

  it('drops an answer for a member who is no longer the one signed in', async () => {
    signIn(BIBI)
    const answer = await restRequest(() => {
      signIn(BOB)
      return answered({ balance: '5' })
    }, schema)
    expect(answer).toEqual({
      success: false,
      error: new Error('logged in user changed or logged out'),
    })
  })

  // the token's last seconds: no more question goes out with it, but an answer still comes
  it('keeps an answer that comes in the last seconds of the token it was asked with', async () => {
    signIn(BIBI)
    setSystemTime(new Date(NOW + 590_000))
    const answer = await restRequest(() => {
      setSystemTime(new Date(NOW + 596_000))
      return answered({ balance: '5' })
    }, schema)
    expect(answer).toEqual({ success: true, value: { balance: 5 } })
  })

  it('takes no answer asked as nobody where somebody signed in meanwhile', async () => {
    const answer = await restRequest(() => {
      signIn(BOB)
      return answered({ balance: '5' })
    }, schema)
    expect(answer.success).toBe(false)
  })

  it("takes the token's successor a POST is answered with, not in the background", async () => {
    signIn(BIBI)
    const renewed = tokenOf(BIBI, { iat: 2 })
    const withSuccessor = () =>
      Promise.resolve({
        data: { balance: '1' },
        error: null,
        status: 200,
        response: new Response(null, { headers: { token: renewed } }),
      })
    await restRequest(withSuccessor, schema, { background: true })
    expect(session.validToken()).toBe(tokenOf(BIBI))
    await restRequest(withSuccessor, schema)
    expect(session.validToken()).toBe(renewed)
  })

  describe('wants the password first', () => {
    const refusal = () => answered(null, 403, { value: '403.14 - Password confirmation required' })

    it('asks the member for it, and the call again', async () => {
      signIn(BIBI)
      const call = mock((_headers: unknown) => refusal())
      const changing = restRequest(call, schema)
      await new Promise((resolve) => setTimeout(resolve))
      expect(passwordConfirmation.isOpen()).toBe(true)
      call.mockImplementation(() => answered({ balance: '2' }))
      passwordConfirmation.settle(true)
      expect(await changing).toEqual({ success: true, value: { balance: 2 } })
      expect(call).toHaveBeenCalledTimes(2)
    })

    it('is a failure where the member does not give it', async () => {
      signIn(BIBI)
      const call = mock((_headers: unknown) => refusal())
      const changing = restRequest(call, schema)
      await new Promise((resolve) => setTimeout(resolve))
      passwordConfirmation.settle(false)
      expect((await changing).success).toBe(false)
      expect(call).toHaveBeenCalledTimes(1)
    })

    it('opens no window for a call made in the background', async () => {
      signIn(BIBI)
      expect((await restRequest(refusal, schema, { background: true })).success).toBe(false)
      expect(passwordConfirmation.isOpen()).toBe(false)
    })
  })
})
