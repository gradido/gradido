import { projectBrandingSchema } from 'shared/browser'
import * as v from 'valibot'

/** The banner of a project, as GET /api/project-branding-banner answers: null where it has none. */
export const projectBrandingBannerSchema = v.object({
  logoUrl: projectBrandingSchema.entries.logoUrl,
})
