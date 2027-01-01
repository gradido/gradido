import { treaty } from '@elysia/eden'
import CONFIG from '@frontend/config'
import m from 'mithril'
import { type ApiRoutes, PASSWORD_CONFIRMATION_REQUIRED, type Result } from 'shared/browser'
import * as v from 'valibot'
import { toastErrorAfterReload } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import { passwordConfirmation } from '@/store/passwordConfirmation'
import { TokenRefused } from './TokenRefused'

/**
 * The backend's REST routes, typed by ApiRoutes (shared/browser): `rest.api.balance.get()`,
 * `rest.api['project-branding-banner']({ alias }).get()`. On the server GraphQL is asked at:
 * behind nginx the wallet's own origin, in development the backend's port. Asked through
 * `restRequest`, which sends the token. The answer stays as the server wrote it: the route's schema
 * reads it (`parseDate` would make a Date of every text that looks like one, a memo's as well).
 */
export const BACKEND_ORIGIN = new URL(CONFIG.GRAPHQL_URI, globalThis.location?.href).origin

export const restClient = treaty<ApiRoutes>(BACKEND_ORIGIN, { parseDate: false })

/** What Eden answers a call with: the body on success, else the status and the body as `error`. */
type RestAnswer = {
  data: unknown
  error: { value: unknown } | null
  status: number
  response?: Response
}
type RestHeaders = { authorization?: string }

/**
 * Asks a REST route with `call`, as the member signed in if one is (`headers`), and reads the
 * answer through `schema`, as `request` does for GraphQL: a failure the wallet is not to blame
 * for -- no network, a status other than 2xx (a refusal with the route's text), an answer that
 * does not fit -- is returned. An answer asked for a member who is no longer the one signed in is
 * none. A token the server takes for none (401, 440) ends the session, as in `request`, and the
 * token's successor a POST is answered with is taken. Where the server wants the password first,
 * the member is asked for it, and the call goes again. Fetch draws nothing by itself: the answer
 * redraws, unless `background`.
 *
 * `anonymous`: asked as nobody, whatever token lies on the device (the sign-in).
 * `token`: the token to ask with in place of `session.validToken()`, which names only a token of
 * the member signed in here: the kept token whose member the server is to name
 * (Session.signInWithKeptToken), or the one a sign-out ends. A refusal ends no session, and is
 * a `TokenRefused`: what comes after it is the caller's to say.
 */
export async function restRequest<const TSchema extends v.GenericSchema>(
  call: (headers: RestHeaders) => Promise<RestAnswer>,
  schema: TSchema,
  {
    background = false,
    anonymous = false,
    token,
  }: { background?: boolean; anonymous?: boolean; token?: string } = {},
): Promise<Result<v.InferOutput<TSchema>>> {
  try {
    const askingMemberId = session.getMember({ untilExpiry: true })?.gradidoID
    const bearer = anonymous ? undefined : (token ?? session.validToken())
    let answer: RestAnswer
    try {
      answer = await call(bearer ? { authorization: `Bearer ${bearer}` } : {})
    } catch (error) {
      return { success: false, error: new Error(String(error)) }
    }
    const currentMemberId = session.getMember({ untilExpiry: true })?.gradidoID
    if (askingMemberId !== currentMemberId) {
      return { success: false, error: new Error('logged in user changed or logged out') }
    }
    const tokenRefused = answer.status === 401 || answer.status === 440
    // a token renewed meanwhile, in another tab, is not the one rejected
    if (bearer && !token && tokenRefused && session.isKeptToken(bearer)) {
      // revoke loads the page anew, at the sign-in: said there
      toastErrorAfterReload(t('error.session-expired'))
      session.revoke(bearer)
    }
    const successor = answer.response?.headers.get('token')
    if (successor && !background) {
      session.updateToken(successor, askingMemberId)
    }
    if (answer.error?.value === PASSWORD_CONFIRMATION_REQUIRED && !background) {
      return (await passwordConfirmation.ask())
        ? restRequest(call, schema)
        : { success: false, error: new Error(t('lite.not-confirmed')) }
    }
    if (answer.error) {
      // a refusal (4xx) in words of the route's: what the member is to be told
      const refusal = answer.status < 500 && typeof answer.error.value === 'string'
      const message = refusal ? String(answer.error.value) : `the server answered ${answer.status}`
      return {
        success: false,
        error: tokenRefused ? new TokenRefused(message) : new Error(message),
      }
    }
    const parsed = v.safeParse(schema, answer.data)
    if (!parsed.success) {
      return {
        success: false,
        error: new Error(`the answer does not fit:\n${v.summarize(parsed.issues)}`),
      }
    }
    return { success: true, value: parsed.output }
  } finally {
    // once the result is ready, not once the answer is here: whoever waits for it takes it before
    // the next frame, which draws it
    if (!background) {
      m.redraw()
    }
  }
}
