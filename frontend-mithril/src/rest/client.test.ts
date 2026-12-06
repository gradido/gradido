import { beforeEach, describe, expect, it, mock, setSystemTime } from 'bun:test'
import * as v from 'valibot'
import { otherTabStores } from '../../test/browserStub'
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
const { session } = await import('@/data/Session')

const NOW = 1760000000000
const schema = v.object({ balance: v.pipe(v.string(), v.transform(Number)) })
const answered = (data: unknown, status = 200, error: unknown = null) =>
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

  it('draws nothing for a question asked in the background', async () => {
    await restRequest(() => answered({ balance: '1' }), schema, { background: true })
    expect(redraw).not.toHaveBeenCalled()
  })

  it('returns a status other than 2xx as a failure', async () => {
    const answer = await restRequest(() => answered(null, 401, { value: 'Unauthorized' }), schema)
    expect(answer).toEqual({ success: false, error: new Error('the server answered 401') })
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

  it('keeps an answer asked as nobody, whoever signs in meanwhile', async () => {
    const answer = await restRequest(() => {
      signIn(BOB)
      return answered({ balance: '5' })
    }, schema)
    expect(answer).toEqual({ success: true, value: { balance: 5 } })
  })
})
