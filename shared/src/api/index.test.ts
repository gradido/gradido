import { describe, expect, it } from 'bun:test'
import { GradidoUnit } from '../data/GradidoUnit'
import { Uuid } from '../data/Uuid'
import { AuthError, AuthErrorType } from '../errorTypes'
import { apiRoutes } from '.'

// the routes with calls of their own: what the macro of `rights` makes of the answer of authGuard
const routes = (
  passed: { member: number; renewedToken?: string },
  refusal: AuthErrorType = AuthErrorType.Unauthorized,
) => {
  const authGuardCalls: string[][] = []
  const checkCalls: [string | undefined, boolean][] = []
  const callArguments: unknown[][] = []
  const app = apiRoutes({
    version: () => ({ commit: 'dev', source: 'unknown' }),
    projectBrandingBanner: async () => null,
    optIn: async ({ code }) =>
      code === '123' ? { success: true } : { success: false, error: new Error('unknown code') },
    authGuard: (rights) => {
      authGuardCalls.push(rights)
      return async (token, renewToken) => {
        checkCalls.push([token, renewToken])
        return token === 'good'
          ? { success: true, value: passed }
          : { success: false, error: new AuthError(refusal) }
      }
    },
    balance: async (member) => ({ balance: String(member) }),
    gdtBalance: async () => ({ balanceGDT: null }),
    ownContributions: async (...called) => {
      callArguments.push(called)
      return { count: 0, contributions: [] }
    },
    communityContributions: async () => ({ count: 0, windowMonths: 3, contributions: [] }),
    contributionsInProgress: async () => ({ count: 1 }),
    openCreations: async (...called) => {
      callArguments.push(called)
      return [{ year: 2026, month: 10, amount: GradidoUnit.fromString('1000') }]
    },
    contributionForm: async () => ({
      openCreations: [],
      creationGroups: [],
      suggestedCreationGroup: null,
    }),
    creationGroupChoice: async () => ({ creationGroups: [], suggestedCreationGroup: null }),
    communityFacts: async () => ({ creationGroups: [], staff: [] }),
    communityStatistics: async () => ({ totalUsers: 7 }),
    supportTickets: async () => ({ count: 0, tickets: [] }),
    supportTicketMessages: async (...called) => {
      callArguments.push(called)
      return []
    },
    listTransactions: async (...called) => {
      callArguments.push(called)
      return { balance: '0.0000', count: 0, linkCount: 0, openLinkCount: 0, transactions: [] }
    },
  })
  const ask = (authorization?: string) =>
    app.handle(
      new Request('http://localhost/api/balance', {
        headers: authorization ? { authorization } : {},
      }),
    )
  const get = (path: string) =>
    app.handle(
      new Request(`http://localhost/api${path}`, { headers: { authorization: 'Bearer good' } }),
    )
  return { authGuardCalls, checkCalls, callArguments, ask, get }
}

describe('rights', () => {
  it('asks authGuard once per route, at definition, with its rights', () => {
    expect(routes({ member: 42 }).authGuardCalls).toEqual([
      ['BALANCE'],
      ['GDT_BALANCE'],
      ['LIST_CONTRIBUTIONS', 'LIST_CREATION_GROUPS'],
      ['LIST_ALL_CONTRIBUTIONS', 'LIST_CREATION_GROUPS'],
      ['LIST_CONTRIBUTIONS'],
      ['OPEN_CREATIONS'],
      ['OPEN_CREATIONS', 'LIST_CREATION_GROUPS', 'MANAGE_OWN_CREATION_GROUPS'],
      ['LIST_CREATION_GROUPS', 'MANAGE_OWN_CREATION_GROUPS'],
      ['LIST_CREATION_GROUPS', 'SEARCH_ADMIN_USERS'],
      ['COMMUNITY_STATISTICS'],
      ['USE_SUPPORT_TICKETS'],
      ['USE_SUPPORT_TICKETS'],
      ['TRANSACTION_LIST'],
    ])
  })

  it('hands the token without "Bearer " on, the member to the route and the successor back', async () => {
    const answer = await routes({ member: 42, renewedToken: 'next' }).ask('Bearer good')
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ balance: '42' })
    expect(answer.headers.get('token')).toBe('next')
  })

  it('asks for no successor on a GET request', async () => {
    const { checkCalls, ask } = routes({ member: 42 })
    await ask('Bearer good')
    expect(checkCalls).toEqual([['good', false]])
  })

  it('sends no token header without a successor', async () => {
    const answer = await routes({ member: 42 }).ask('Bearer good')
    expect(answer.status).toBe(200)
    expect(answer.headers.get('token')).toBeNull()
  })

  it.each([
    [AuthErrorType.Unauthorized, 401],
    [AuthErrorType.Forbidden, 403],
    [AuthErrorType.TimedOut, 440],
  ])('answers the status of the refusal %p of authGuard (%p)', async (refusal, code) => {
    const answer = await routes({ member: 42 }, refusal).ask('Bearer bad')
    expect(answer.status).toBe(code)
    expect(answer.headers.get('token')).toBeNull()
  })
})

describe('the routes the wallet only reads', () => {
  const counterparty = Uuid.v4()

  it('hand the member and the parameters, read from the query text, to the call', async () => {
    const { callArguments, get } = routes({ member: 42 })
    expect((await get('/contributions/own?currentPage=2&pageSize=25&withGroups=true')).status).toBe(
      200,
    )
    expect((await get('/open-creations?timezoneOffset=-60')).status).toBe(200)
    expect((await get('/support-tickets/7/messages')).status).toBe(200)
    expect(
      (
        await get(
          `/transactions?currentPage=1&pageSize=25&counterpartyGradidoId=${counterparty.toString()}`,
        )
      ).status,
    ).toBe(200)
    expect(callArguments).toEqual([
      [42, { currentPage: 2, pageSize: 25, withGroups: true }],
      [42, { timezoneOffset: -60 }],
      [42, { id: 7 }],
      [42, { currentPage: 1, pageSize: 25, counterpartyGradidoId: counterparty }],
    ])
  })

  it("send the server's objects as the text JSON makes of them", async () => {
    const answer = await routes({ member: 42 }).get('/open-creations?timezoneOffset=0')
    expect(await answer.json()).toEqual([{ year: 2026, month: 10, amount: '1000' }])
  })

  it('refuse a parameter that does not fit, without asking the call', async () => {
    const { callArguments, get } = routes({ member: 42 })
    expect((await get('/contributions/own?currentPage=0&pageSize=25')).status).toBe(422)
    expect((await get('/open-creations?timezoneOffset=9999')).status).toBe(422)
    expect((await get('/support-tickets?currentPage=1&pageSize=26')).status).toBe(422)
    expect((await get('/transactions?currentPage=1&pageSize=101')).status).toBe(422)
    expect(
      (
        await get(
          `/transactions?currentPage=1&pageSize=25&counterpartyCommunityUuid=${counterparty}`,
        )
      ).status,
    ).toBe(422)
    expect(callArguments).toEqual([])
  })

  it('answer a code of a link that still sets a password, else refuse it with the text', async () => {
    const { get } = routes({ member: 42 })
    const valid = await get('/opt-in/123')
    expect(await valid.json()).toEqual({ valid: true })
    const refused = await get('/opt-in/0ld')
    expect(refused.status).toBe(404)
    expect(await refused.text()).toBe('unknown code')
  })

  it('are kept by no browser', async () => {
    const answer = await routes({ member: 42 }).get('/contributions/in-progress-count')
    expect(await answer.json()).toEqual({ count: 1 })
    expect(answer.headers.get('cache-control')).toBe('no-store')
  })
})
