import { describe, expect, it } from 'bun:test'
import { AuthError, AuthErrorType } from '../errorTypes'
import { apiRoutes } from '.'

// the routes with calls of their own: what the macro of `rights` makes of the answer of authGuard
const routes = (
  passed: { member: number; renewedToken?: string },
  refusal: AuthErrorType = AuthErrorType.Unauthorized,
) => {
  const authGuardCalls: string[][] = []
  const checkCalls: [string | undefined, boolean][] = []
  const app = apiRoutes({
    version: () => ({ commit: 'dev', source: 'unknown' }),
    projectBrandingBanner: async () => null,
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
  })
  const ask = (authorization?: string) =>
    app.handle(
      new Request('http://localhost/api/balance', {
        headers: authorization ? { authorization } : {},
      }),
    )
  return { authGuardCalls, checkCalls, ask }
}

describe('rights', () => {
  it('asks authGuard once per route, at definition, with its rights', () => {
    expect(routes({ member: 42 }).authGuardCalls).toEqual([['BALANCE'], ['GDT_BALANCE']])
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
