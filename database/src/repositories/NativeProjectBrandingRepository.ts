// AI-GENERATED — not an architecture reference
import { Result } from 'shared'
import type { NativeProjectBrandingQueries } from 'shared-native'
import { DBNotFoundError } from '../errorTypes'
import { ProjectBrandingRepository } from './ProjectBrandingRepository'

/** ProjectBrandingRepository with its reads in C++, on libuv's thread pool. */
export class NativeProjectBrandingRepository extends ProjectBrandingRepository {
  constructor(private readonly native: NativeProjectBrandingQueries) {
    super()
  }

  override async logoUrl(alias: string): Promise<Result<string | null, DBNotFoundError>> {
    const logoUrl = await this.native.logoUrl(alias)
    return logoUrl === undefined
      ? { success: false, error: new DBNotFoundError('project_brandings', `alias = ${alias}`) }
      : { success: true, value: logoUrl }
  }
}
