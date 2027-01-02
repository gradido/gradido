import { describe, expect, it } from 'bun:test'
import { GradidoUnit } from '../data/GradidoUnit'
import { Uuid } from '../data/Uuid'
import { AuthError, AuthErrorType } from '../errorTypes'
import { apiRoutes } from '.'

const MEMBER = {
  gradidoID: '6f1c4ad5-4e5b-4c2a-9a0e-3f3c6f6b8e11',
  communityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
  alias: 'BBB',
  firstName: 'Bibi',
  lastName: 'Bloxberg',
  language: 'de',
  role: null,
  createdAt: '2026-12-31T00:00:00.000Z',
  email: 'bibi@bloxberg.de',
  emailChecked: true,
  klickTipp: { newsletterState: false },
  avatar: null,
  avatarVisibleToMembers: true,
  creationAllowed: true,
  firstCreationStatus: null,
  aliasSettled: true,
  eventMatchingArrival: null,
  firstCreationEligible: false,
  transfersInChat: true,
  gmsAllowed: false,
  gmsPublishLocation: 'GMS_LOCATION_TYPE_APPROXIMATE',
  humhubAllowed: false,
  userLocation: null,
  hideAmountGDD: false,
  hideAmountGDT: false,
}

const HOME_COMMUNITY = {
  foreign: false,
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Gradido Entwicklung',
  description: null,
  url: 'http://localhost/api/',
}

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
    login: async (...called) => {
      callArguments.push(called)
      return called[0].password === 'Aa12345_'
        ? { success: true, value: { token: 'session', member: { ...MEMBER, liteToken: null } } }
        : { success: false, error: new Error('No user with this credentials') }
    },
    verifyLogin: async (...called) => {
      callArguments.push(called)
      return MEMBER
    },
    logout: async (...called) => {
      callArguments.push(called)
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
    reachableCommunities: async () => [HOME_COMMUNITY],
    accountSettings: async () => ({
      email: 'bibi@bloxberg.de',
      pendingEmailChange: null,
      aliasStatus: { changesLeft: 4, nextChangeAt: null, ownAliases: [] },
    }),
    supportTickets: async () => ({ count: 0, tickets: [] }),
    supportTicketMessages: async (...called) => {
      callArguments.push(called)
      return []
    },
    listTransactions: async (...called) => {
      callArguments.push(called)
      return { balance: '0.0000', count: 0, linkCount: 0, openLinkCount: 0, transactions: [] }
    },
    changePassword: async (...called) => {
      callArguments.push(called)
      return called[1].password === 'Aa12345_'
        ? { success: true, value: { liteToken: called[1].keepSignedIn ? 'lite_new' : null } }
        : { success: false, error: new Error('Old password is invalid') }
    },
    saveThankYouCardSettings: async (...called) => {
      callArguments.push(called)
      return called[1].pin === '111111'
        ? { success: false, error: new Error('Invalid thank you card pin') }
        : { success: true, value: { maxPerPayment: '50', maxPerDay: called[1].maxPerDay ?? '100' } }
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
  const post = (path: string, body: unknown) =>
    app.handle(
      new Request(`http://localhost/api${path}`, {
        method: 'POST',
        headers: { authorization: 'Bearer good', 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    )
  return { app, authGuardCalls, checkCalls, callArguments, ask, get, post }
}

describe('rights', () => {
  it('asks authGuard once per route, at definition, with its rights', () => {
    expect(routes({ member: 42 }).authGuardCalls).toEqual([
      ['VERIFY_LOGIN'],
      ['LOGOUT'],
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
      ['UPDATE_USER_INFOS', 'MANAGE_OWN_EMAIL'],
      ['USE_SUPPORT_TICKETS'],
      ['USE_SUPPORT_TICKETS'],
      ['TRANSACTION_LIST'],
      ['UPDATE_USER_INFOS', 'START_LITE_SESSION'],
      ['MANAGE_OWN_THANK_YOU_CARD'],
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
    [AuthErrorType.PasswordConfirmationRequired, 403],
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

describe('the communities Gradido can be sent to', () => {
  it('are answered to a guest, without a token and without a check', async () => {
    const { app, checkCalls } = routes({ member: 42 })
    const answer = await app.handle(new Request('http://localhost/api/reachable-communities'))
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual([HOME_COMMUNITY])
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(checkCalls).toEqual([])
  })
})

describe('the sign-in', () => {
  const BIBI = { email: ' Bibi@Bloxberg.de', password: 'Aa12345_' }

  it('asks for no token, and answers the member with the session token in the header', async () => {
    const { callArguments, checkCalls, post } = routes({ member: 42 })
    const answer = await post('/login', BIBI)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ ...MEMBER, liteToken: null })
    expect(answer.headers.get('token')).toBe('session')
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(checkCalls).toEqual([])
    expect(callArguments).toEqual([[{ email: 'bibi@bloxberg.de', password: 'Aa12345_' }]])
  })

  it('refuses it with the text and without a token', async () => {
    const refused = await routes({ member: 42 }).post('/login', { ...BIBI, password: 'wrong' })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('No user with this credentials')
    expect(refused.headers.get('token')).toBeNull()
  })

  it('is verified as a POST, which renews the token', async () => {
    const { callArguments, checkCalls, post } = routes({ member: 42, renewedToken: 'next' })
    const answer = await post('/verify-login', undefined)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual(MEMBER)
    expect(answer.headers.get('token')).toBe('next')
    expect(checkCalls).toEqual([['good', true]])
    expect(callArguments).toEqual([[42]])
  })
})

describe('the sign-out', () => {
  it('hands on the member and the long-lived sign-in to end', async () => {
    const { callArguments, post } = routes({ member: 42 })
    const answer = await post('/logout', { liteToken: 'lite_bibi' })
    expect(await answer.json()).toEqual({ signedOut: true })
    expect((await post('/logout', {})).status).toBe(200)
    expect(callArguments).toEqual([
      [42, { liteToken: 'lite_bibi' }],
      [42, {}],
    ])
  })
})

describe('the change of the password', () => {
  const NEW = { password: 'Aa12345_', passwordNew: 'Neues_Wort1', keepSignedIn: true }

  it('hands the member and the body on, renews the token and answers the new sign-in', async () => {
    const { callArguments, checkCalls, post } = routes({ member: 42, renewedToken: 'next' })
    const answer = await post('/password', NEW)
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ liteToken: 'lite_new' })
    expect(answer.headers.get('token')).toBe('next')
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(checkCalls).toEqual([['good', true]])
    expect(callArguments).toEqual([[42, NEW]])
  })

  it('refuses it with the text where the password in force is wrong', async () => {
    const refused = await routes({ member: 42 }).post('/password', { ...NEW, password: 'wrong' })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('Old password is invalid')
  })

  it('refuses a new password that breaks the rules, without asking the call', async () => {
    const { callArguments, post } = routes({ member: 42 })
    expect((await post('/password', { ...NEW, passwordNew: 'short' })).status).toBe(422)
    expect(callArguments).toEqual([])
  })

  it('says the password is to be confirmed where the sign-in leaves it to the password', async () => {
    const answer = await routes({ member: 42 }, AuthErrorType.PasswordConfirmationRequired).ask(
      'Bearer lite',
    )
    expect(await answer.text()).toBe('403.14 - Password confirmation required')
  })
})

describe('the change of the thank-you card settings', () => {
  it('hands on only what is given, and answers the limits as they stand', async () => {
    const { callArguments, post } = routes({ member: 42 })
    const answer = await post('/thank-you-card/settings', { maxPerDay: '70.5' })
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ maxPerPayment: '50', maxPerDay: '70.5' })
    expect(answer.headers.get('cache-control')).toBe('no-store')
    expect(callArguments).toEqual([[42, { maxPerDay: '70.5' }]])
  })

  it('refuses it with the text where the server does', async () => {
    const refused = await routes({ member: 42 }).post('/thank-you-card/settings', { pin: '111111' })
    expect(refused.status).toBe(400)
    expect(await refused.text()).toBe('Invalid thank you card pin')
  })

  it.each([
    ['nothing', {}],
    ['a limit of 0', { maxPerPayment: '0' }],
    ['a limit below 0', { maxPerDay: '-5' }],
    ['a limit that is no amount', { maxPerDay: '5,5' }],
    ['a PIN of five digits', { pin: '12345' }],
  ])('refuses %s without asking the call', async (_, body) => {
    const { callArguments, post } = routes({ member: 42 })
    expect((await post('/thank-you-card/settings', body)).status).toBe(422)
    expect(callArguments).toEqual([])
  })
})
