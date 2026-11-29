import { projectBrandingBannerSchema } from '@/data/ProjectBranding.schema'
import { projectBrandingBanner } from '@/graphql/account'
import { Resource } from './Resource'

/**
 * The banner of the project a sign-in or a registration is for: the frame around the page asks
 * for it, and the page sends the project's name along once the server knew it. A name the
 * server does not know is no project.
 */
export const projectBranding = new Resource(projectBrandingBanner, projectBrandingBannerSchema)
