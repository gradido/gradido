import { treaty } from '@elysia/eden'
import CONFIG from '@frontend/config'
import type { ApiRoutes } from 'shared/browser'
import { session } from '@/data/Session'

/**
 * The backend's REST routes, typed by RestRoutes (shared/browser): `rest.api.balance.get()`,
 * `rest.api['project-branding-banner']({ alias }).get()`. On the server GraphQL is asked at:
 * behind nginx the wallet's own origin, in development the backend's port. Sent as the member
 * signed in, if one is.
 */
export const rest = treaty<ApiRoutes>(
  new URL(CONFIG.GRAPHQL_URI, globalThis.location?.href).origin,
  {
    headers: () => {
      const bearer = session.validToken()
      return bearer ? { authorization: `Bearer ${bearer}` } : undefined
    },
  },
)
