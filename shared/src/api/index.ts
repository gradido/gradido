import Elysia, { status } from 'elysia'
import * as v from 'valibot'
import { AuthError, Result } from '../errorTypes'
import {
  BalanceResult,
  balanceResultSchema,
  GdtBalanceResult,
  gdtBalanceResultSchema,
  ProjectBrandingBannerParameter,
  ProjectBrandingBannerResult,
  projectBrandingBannerParameterSchema,
  projectBrandingBannerResultSchema,
  VersionResult,
  versionSchema,
} from '../schema/api.schema'

/** Who the session token names, and with `renew` its successor; null where the check fails: a 401. */
type Check<Member> = (
  token: string | undefined,
  renewToken: boolean,
) => Promise<Result<{ member: Member; renewedToken?: string }, AuthError>>

type ApiCalls<Member> = {
  version: () => VersionResult
  /** The project's banner; null where there is none, or no such project: a 404. */
  projectBrandingBanner: (
    params: ProjectBrandingBannerParameter,
  ) => Promise<ProjectBrandingBannerResult | null>
  /**
   * The check of a route that needs `rights`, made once where the route is defined: it throws for
   * a right it cannot check. It passes a member whose role holds every right.
   */
  authGuard: (rights: string[]) => Check<Member>
  /** The member's balance as it stands now. */
  balance: (member: Member) => Promise<BalanceResult>
  /** The member's GDT sum, asked of the GDT server. */
  gdtBalance: (member: Member) => Promise<GdtBalanceResult>
}

// `Member` is what `authGuard` passes to the routes: the wallet's type of the routes does not need it
export function apiRoutes<Member>(call: ApiCalls<Member>) {
  return (
    new Elysia({ prefix: '/api' })
      // public routes
      // Build version — lets a backend-only deploy be verified from outside (the frontend/
      // admin bundle hashes only track their own builds). Public, read-only, no secrets.
      .get('/version', () => call.version(), { response: versionSchema })
      // The banner of a project, for the sign-in and registration pages: public, no token read.
      .get(
        '/project-branding-banner/:alias',
        async ({ params }) =>
          (await call.projectBrandingBanner(params)) ?? status(404, 'Not Found'),
        {
          params: projectBrandingBannerParameterSchema,
          response: { 200: projectBrandingBannerResultSchema, 404: v.string() },
        },
      )
      // The rights of a route, as `@Authorized([...])` gives them to a resolver: `{ rights: [...] }`.
      // As isAuthorized, the answer carries the token's successor in the `token` header. A route
      // the wallet asks on its own opts out with `{ rights: { rights: [...], renew: false } }`:
      // else an open tab keeps the session alive.
      .macro({
        rights: (options: string[] | { rights: string[] }) => {
          const { rights } = Array.isArray(options) ? { rights: options } : options

          const check = call.authGuard(rights)
          return {
            async resolve({ request, set }) {
              const passed = await check(
                request.headers.get('authorization')?.replace(/^Bearer /, ''),
                request.method === 'POST', // token refresh only on post requests, TODO: check if PUT and/or DELETE should join the club
              )
              if (!passed.success) {
                const { code, response } = passed.error.status
                return status(code, response)
              }
              if (passed.value?.renewedToken) {
                set.headers.token = passed.value?.renewedToken
              }
              return { member: passed.value?.member }
            },
          }
        },
      })
      // The member's balance, cheap enough to be asked for often: the token is checked, not
      // renewed. No GraphQL, no GDT, no counts.
      .get(
        '/balance',
        ({ member, set }) => {
          set.headers['cache-control'] = 'no-store'
          return call.balance(member)
        },
        {
          rights: { rights: ['BALANCE'] },
          response: { 200: balanceResultSchema, 401: v.string() },
        },
      )
      // The member's GDT sum, beside the balance on the pages that show both accounts: the token
      // is checked, not renewed.
      .get(
        '/gdt-balance',
        ({ member, set }) => {
          set.headers['cache-control'] = 'no-store'
          return call.gdtBalance(member)
        },
        {
          rights: { rights: ['GDT_BALANCE'] },
          response: { 200: gdtBalanceResultSchema, 401: v.string() },
        },
      )
  )
}
export type ApiRoutes = ReturnType<typeof apiRoutes>
