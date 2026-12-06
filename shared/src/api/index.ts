import Elysia, { status } from 'elysia'
import * as v from 'valibot'
import { projectBrandingSchema } from '../schema/projectBranding.schema'

export const versionSchema = v.object({
  commit: v.string(),
  source: v.picklist(['git', 'env', 'unknown']),
})
export type VersionResult = v.InferOutput<typeof versionSchema>

export const projectBrandingBannerParameterSchema = v.object({
  alias: projectBrandingSchema.entries.alias,
})
export type ProjectBrandingBannerParameter = v.InferOutput<
  typeof projectBrandingBannerParameterSchema
>

export const projectBrandingBannerResultSchema = v.object({ logoUrl: v.string() })
export type ProjectBrandingBannerResult = v.InferOutput<typeof projectBrandingBannerResultSchema>

export const balanceResultSchema = v.object({ balance: v.string() })
export type BalanceResult = v.InferOutput<typeof balanceResultSchema>

// null: GDT is off, or the GDT server could not be asked -- no amount, not 0
export const gdtBalanceResultSchema = v.object({ balanceGDT: v.nullable(v.number()) })
export type GdtBalanceResult = v.InferOutput<typeof gdtBalanceResultSchema>

/** Who the session token names, and with `renew` its successor; null where the check fails: a 401. */
type Check<Member> = (
  token: string | undefined,
) => Promise<{ member: Member; token?: string } | null>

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
  authGuard: (rights: string[], renew: boolean) => Check<Member>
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
        rights: (options: string[] | { rights: string[]; renew: boolean }) => {
          const { rights, renew } = Array.isArray(options)
            ? { rights: options, renew: true }
            : options
          const check = call.authGuard(rights, renew)
          return {
            async resolve({ request, set }) {
              const passed = await check(
                request.headers.get('authorization')?.replace(/^Bearer /, ''),
              )
              if (!passed) {
                return status(401, 'Unauthorized')
              }
              if (passed.token) {
                set.headers.token = passed.token
              }
              return { member: passed.member }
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
          rights: { rights: ['BALANCE'], renew: false },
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
          rights: { rights: ['GDT_BALANCE'], renew: false },
          response: { 200: gdtBalanceResultSchema, 401: v.string() },
        },
      )
  )
}
export type ApiRoutes = ReturnType<typeof apiRoutes>
