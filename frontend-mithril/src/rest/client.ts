import { treaty } from '@elysia/eden'
import CONFIG from '@frontend/config'
import m from 'mithril'
import type { ApiRoutes, Result } from 'shared/browser'
import * as v from 'valibot'
import { session } from '@/data/Session'

/**
 * The backend's REST routes, typed by ApiRoutes (shared/browser): `rest.api.balance.get()`,
 * `rest.api['project-branding-banner']({ alias }).get()`. On the server GraphQL is asked at:
 * behind nginx the wallet's own origin, in development the backend's port. Sent as the member
 * signed in, if one is.
 */
export const restClient = treaty<ApiRoutes>(
  new URL(CONFIG.GRAPHQL_URI, globalThis.location?.href).origin,
  {
    headers: () => {
      const bearer = session.validToken()
      return bearer ? { authorization: `Bearer ${bearer}` } : undefined
    },
  },
)

/** What Eden answers a call with: the body on success, else the status and the body as `error`. */
type RestAnswer = { data: unknown; error: unknown; status: number }

// TODO: take updated token from POST requests
/**
 * Asks a REST route with `call` and reads the answer through `schema`, as `request` does for
 * GraphQL: a failure the wallet is not to blame for -- no network, a status other than 2xx, an
 * answer that does not fit -- is returned. An answer asked for a member who is no longer the one
 * signed in is none. Fetch draws nothing by itself: the answer redraws, unless `background`.
 */
export async function restRequest<const TSchema extends v.GenericSchema>(
  call: () => Promise<RestAnswer>,
  schema: TSchema,
  { background = false } = {},
): Promise<Result<v.InferOutput<TSchema>>> {
  const askingMemberId = session.getMember({ untilExpiry: true })?.gradidoID
  let answer: RestAnswer
  try {
    answer = await call()
  } catch (error) {
    return { success: false, error: new Error(String(error)) }
  } finally {
    if (!background) {
      m.redraw()
    }
  }
  const currentMemberId = session.getMember({ untilExpiry: true })?.gradidoID
  if (askingMemberId !== currentMemberId) {
    return { success: false, error: new Error('logged in user changed or logged out') }
  }
  if (answer.error) {
    return { success: false, error: new Error(`the server answered ${answer.status}`) }
  }
  const parsed = v.safeParse(schema, answer.data)
  if (!parsed.success) {
    return {
      success: false,
      error: new Error(`the answer does not fit:\n${v.summarize(parsed.issues)}`),
    }
  }
  return { success: true, value: parsed.output }
}
