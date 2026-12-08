import { projectBrandingsRepro } from 'database'
import { ProjectBrandingBannerParameter } from 'shared'

/**
 * The banner of a project, at GET /api/project-branding-banner/<alias>: the same as the GraphQL
 * query `projectBrandingBanner`, which every visitor may ask (an inalienable right), so no token
 * is read. An alias no project has is a 404; a failed query throws and becomes a 500.
 */
export async function projectBrandingBanner({ alias }: ProjectBrandingBannerParameter) {
  const logoUrl = await projectBrandingsRepro().logoUrl(alias)
  return logoUrl ? { logoUrl } : null
}
