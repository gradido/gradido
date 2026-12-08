import { describe, expect, it } from 'bun:test'
import { apiRoutes } from '.'

// the routes with calls of their own: what the macro of `rights` makes of the answer of authGuard
const routes = (passed: { member: number; token?: string } | null) => {
  const authGuardCalls: [string[], boolean][] = []
  const app = apiRoutes({
    version: () => ({ commit: 'dev', source: 'unknown' }),
    projectBrandingBanner: async () => null,
    authGuard: (rights, renew) => {
      authGuardCalls.push([rights, renew])
      return async (token) => (token === 'good' ? passed : null)
    },
    balance: async (member) => ({ balance: String(member) }),
    gdtBalance: async () => ({ balanceGDT: null }),
  })
  const ask = (authorization?: string) =>
    app.handle(
      new Request('http://localhost/api/balance', {
        headers: authorization ? { authorization } : {},
      }),
    )
  return { authGuardCalls, ask }
}

describe('rights', () => {
  it('asks authGuard once per route, at definition, with its rights', () => {
    expect(routes(null).authGuardCalls).toEqual([
      [['BALANCE'], false],
      [['GDT_BALANCE'], false],
    ])
  })

  it('hands the token without "Bearer " on, the member to the route and the successor back', async () => {
    const answer = await routes({ member: 42, token: 'next' }).ask('Bearer good')
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ balance: '42' })
    expect(answer.headers.get('token')).toBe('next')
  })

  it('answers 401 where authGuard passes nobody', async () => {
    const answer = await routes({ member: 42 }).ask('Bearer bad')
    expect(answer.status).toBe(401)
    expect(answer.headers.get('token')).toBeNull()
  })
})
