// AI-GENERATED — not an architecture reference

import { randomBytes, timingSafeEqual } from 'node:crypto'
import { type Cookie, Elysia } from 'elysia'
import { AuthCheckerFn, ResolverData } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import { CONFIG } from '@/config'
import { isAuthorized } from '@/graphql/directive/isAuthorized'
import { Context, context as requestContext } from '@/server/context'

export const LITE_WALLET_PATH = '/lite'
export const LITE_WALLET_LOGIN_PATH = `${LITE_WALLET_PATH}/login`

// The session token (the JWT the wallet carries in a header), and the token every form sends
// back: a browser that knows no SameSite sends the session along with a form of another site.
const SESSION_COOKIE = 'lite_wallet_session'
const CSRF_COOKIE = 'lite_wallet_csrf'

// Read by script nowhere, sent to the lite wallet's own paths only. No Max-Age: the session ends
// with the browser, or after JWT_EXPIRES_IN without a request, as in the wallet.
const cookieOptions = () => ({
  path: LITE_WALLET_PATH,
  httpOnly: true,
  secure: CONFIG.COMMUNITY_URL.startsWith('https://'),
})

type Cookies = Record<string, Cookie<unknown>>

export const startSession = (cookie: Cookies, token: string): void => {
  cookie[SESSION_COOKIE].set({ ...cookieOptions(), value: token, sameSite: 'lax' })
}

export const endSession = (cookie: Cookies): void => {
  cookie[SESSION_COOKIE].set({ ...cookieOptions(), value: '', maxAge: 0 })
}

/** The token for the hidden field of a form; a browser that has none yet gets one. */
export function csrfTokenOf(cookie: Cookies): string {
  const token = cookie[CSRF_COOKIE].value
  if (typeof token === 'string' && token !== '') {
    return token
  }
  const fresh = randomBytes(32).toString('base64url')
  cookie[CSRF_COOKIE].set({ ...cookieOptions(), value: fresh, sameSite: 'strict' })
  return fresh
}

/** Whether a form came back with the token of this browser. */
export function csrfHolds(cookie: Cookies, sent: string): boolean {
  const token = cookie[CSRF_COOKIE].value
  if (typeof token !== 'string' || token === '' || token.length !== sent.length) {
    return false
  }
  return timingSafeEqual(Buffer.from(token), Buffer.from(sent))
}

/**
 * The guard of the lite wallet's pages: `{ liteWalletRights: [...] }` on a route lets through
 * the member who holds these rights and hands the route `member`; everybody else is sent to the
 * sign-in. The check is the GraphQL API's own (isAuthorized), on the token of the cookie, and
 * the token it renews goes back into the cookie.
 */
export const liteWalletAuth = new Elysia({ name: 'liteWalletAuth' }).macro({
  liteWalletRights: (rights: RIGHTS[]) => ({
    async resolve({ request, cookie, set, status }) {
      const context = requestContext({ request })
      const token = cookie[SESSION_COOKIE].value
      context.token = typeof token === 'string' && token !== '' ? token : null
      // a function, though its type allows a class as well
      const check = isAuthorized as AuthCheckerFn<Context>
      const authorized = await Promise.resolve(
        check({ context } as ResolverData<Context>, rights),
      ).catch(() => false)
      if (!authorized || !context.user) {
        // not redirect(): on Node it wants an absolute address
        set.headers.location = LITE_WALLET_LOGIN_PATH
        return status(303)
      }
      const renewed = context.setHeaders.find(({ key }) => key === 'token')
      if (renewed) {
        startSession(cookie, renewed.value)
      }
      return { member: context.user }
    },
  }),
})
