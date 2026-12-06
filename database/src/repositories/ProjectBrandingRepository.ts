import { eq, sql } from 'drizzle-orm'
import { NativeProjectBrandingQueries } from 'shared-native'
import { prepared, projectBrandingsTable } from '..'

/**
 * What the services read about projects, at `AppDatabase.getInstance().projectBrandings`. With
 * EXPERIMENTAL_NATIVE_DB on, AppDatabase hands out a NativeProjectBrandingRepository instead.
 */
export class ProjectBrandingRepository {
  /**
   * The banner of the project with this alias: its logoUrl, null for a project without one.
   * An alias no project has is an expected miss, not an error; a failed query still throws.
   */
  async logoUrl(alias: string): Promise<string | null> {
    const result = await prepared((tx) => {
      const alias = sql.placeholder('alias')
      return tx
        .select({ logoUrl: projectBrandingsTable.logoUrl })
        .from(projectBrandingsTable)
        .where(eq(projectBrandingsTable.alias, alias))
        .limit(1)
    }).execute({ alias })
    return result.at(0)?.logoUrl ?? null
  }
}

/** ProjectBrandingRepository with its reads in C++, on libuv's thread pool. */
export class NativeProjectBrandingRepository extends ProjectBrandingRepository {
  constructor(private readonly native: NativeProjectBrandingQueries) {
    super()
  }

  override async logoUrl(alias: string): Promise<string | null> {
    return (await this.native.logoUrl(alias)) ?? null
  }
}
