// AI-GENERATED — not an architecture reference
import { Result } from 'shared'
import { DBNotFoundError } from '../errorTypes'
import { dbGetProjectLogoURL } from '../queries/projectBranding'

/**
 * What the services read about projects, at `AppDatabase.getInstance().projectBrandings`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeProjectBrandingRepository instead.
 */
export class ProjectBrandingRepository {
  /** The logo url of the project with the alias, null where it has none. */
  logoUrl(alias: string): Promise<Result<string | null, DBNotFoundError>> {
    return dbGetProjectLogoURL(alias)
  }
}
