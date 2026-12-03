import { projectBrandingsRepro } from 'database'
import { Elysia, status } from 'elysia'
import * as v from 'valibot'

/**
 * The banner of a project, at GET /api/project-branding-banner/<alias>: the same as the GraphQL
 * query `projectBrandingBanner`, which every visitor may ask (an inalienable right), so no token
 * is read. An alias no project has is a 404; a failed query throws and becomes a 500.
 */
export const projectBrandingBannerRoutes = new Elysia().get(
  '/api/project-branding-banner/:alias',
  async ({ params: { alias } }) => {
    const logoUrl = await projectBrandingsRepro().logoUrl(alias)
    return logoUrl ? { logoUrl } : status(404, 'Not Found')
  },
  {
    params: v.object({ alias: v.pipe(v.string(), v.maxLength(32)) }),
    response: { 200: v.object({ logoUrl: v.nullable(v.string()) }), 404: v.string() },
  },
)
