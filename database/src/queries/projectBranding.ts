import { eq } from 'drizzle-orm'
import { ProjectBranding, Result } from 'shared'
import { drizzleDb } from '../AppDatabase'
import { DBNotFoundError } from '../errorTypes'
import {
  ProjectBrandingInsert,
  ProjectBrandingSelect,
  projectBrandingsTable,
} from '../schemas/drizzle.schema'

// TODO: replace with a valibot schema derived from the drizzle db schema
/**
 * Converts a ProjectBranding object to a ProjectBrandingInsert object to be used in database operations.
 * @param projectBranding - The ProjectBranding object to convert.
 * @returns The converted ProjectBrandingInsert object.
 */
function toDbInsert(projectBranding: ProjectBranding): ProjectBrandingInsert {
  return {
    // Omit ID when inserting (autoincrement) or set it if it exists
    id: projectBranding.id ?? undefined,
    name: projectBranding.name,
    alias: projectBranding.alias,
    // Set null in DB if undefined/null
    description: projectBranding.description ?? null,
    spaceId: projectBranding.spaceId ?? null,
    spaceUrl: projectBranding.spaceUrl ?? null,
    // Convert boolean to tinyint (1/0)
    newUserToSpace: projectBranding.newUserToSpace ? 1 : 0,
    logoUrl: projectBranding.logoUrl ?? null,
  }
}

export async function dbUpsertProjectBranding(
  projectBranding: ProjectBranding,
): Promise<ProjectBranding> {
  if (projectBranding.id) {
    await drizzleDb()
      .update(projectBrandingsTable)
      .set(toDbInsert(projectBranding))
      .where(eq(projectBrandingsTable.id, projectBranding.id))

    return projectBranding
  } else {
    const drizzleProjectBranding = toDbInsert(projectBranding)
    const result = await drizzleDb().insert(projectBrandingsTable).values(drizzleProjectBranding)

    projectBranding.id = result[0].insertId
    return projectBranding
  }
}

export async function dbFindProjectSpaceUrl(alias: string): Promise<string | null | undefined> {
  const result = await drizzleDb()
    .select({ spaceUrl: projectBrandingsTable.spaceUrl })
    .from(projectBrandingsTable)
    .where(eq(projectBrandingsTable.alias, alias))
    .limit(1)
  return result.at(0)?.spaceUrl
}

export async function dbFindProjectSpaceId(alias: string): Promise<number | null | undefined> {
  const result = await drizzleDb()
    .select({ spaceId: projectBrandingsTable.spaceId })
    .from(projectBrandingsTable)
    .where(eq(projectBrandingsTable.alias, alias))
    .limit(1)
  return result.at(0)?.spaceId
}
/**
 * The banner of the project with this alias: its logoUrl, null for a project without one.
 * An alias no project has is an expected miss, not an error; a failed query still throws.
 */
export async function dbGetProjectLogoURL(
  alias: string,
): Promise<Result<string | null, DBNotFoundError>> {
  const result = await drizzleDb()
    .select({ logoUrl: projectBrandingsTable.logoUrl })
    .from(projectBrandingsTable)
    .where(eq(projectBrandingsTable.alias, alias))
    .limit(1)
  const firstEntry = result.at(0)
  return firstEntry
    ? { success: true, value: firstEntry.logoUrl }
    : { success: false, error: new DBNotFoundError('project_brandings', `alias = ${alias}`) }
}

export async function dbFindAllProjectBrandings(): Promise<ProjectBrandingSelect[]> {
  const result = await drizzleDb().select().from(projectBrandingsTable)
  return result
}

export async function dbFindProjectBrandingById(
  id: number,
): Promise<ProjectBrandingSelect | undefined> {
  const result = await drizzleDb()
    .select()
    .from(projectBrandingsTable)
    .where(eq(projectBrandingsTable.id, id))
    .limit(1)
  return result.at(0)
}

export async function dbFindProjectBrandingByAlias(
  alias: string,
): Promise<ProjectBrandingSelect | undefined> {
  const result = await drizzleDb()
    .select()
    .from(projectBrandingsTable)
    .where(eq(projectBrandingsTable.alias, alias))
    .limit(1)
  return result.at(0)
}

export async function dbDeleteProjectBranding(id: number): Promise<void> {
  await drizzleDb().delete(projectBrandingsTable).where(eq(projectBrandingsTable.id, id))
}
