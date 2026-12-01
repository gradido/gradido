import { ProjectBrandingInput } from '@input/ProjectBrandingInput'
import { ProjectBranding } from '@model/ProjectBranding'
import { Space } from '@model/Space'
import { SpaceList } from '@model/SpaceList'
import {
  dbDeleteProjectBranding,
  dbFindAllProjectBrandings,
  dbFindProjectBrandingById,
  dbGetProjectLogoURL,
  dbUpsertProjectBranding,
  projectBrandingsTable,
} from 'database'
import { getLogger } from 'log4js'
import { projectBrandingSchema } from 'shared'
import { Arg, Authorized, ID, Int, Mutation, Query, Resolver } from 'type-graphql'
import * as v from 'valibot'
import { HumHubClient } from '@/apis/humhub/HumHubClient'
import { RIGHTS } from '@/auth/RIGHTS'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { LogError } from '@/server/LogError'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.ProjectBrandingResolver`)

@Resolver(() => ProjectBranding)
export class ProjectBrandingResolver {
  @Query(() => [ProjectBranding])
  @Authorized([RIGHTS.PROJECT_BRANDING_VIEW])
  async projectBrandings(): Promise<ProjectBranding[]> {
    return (await dbFindAllProjectBrandings()).map(
      (entity: typeof projectBrandingsTable.$inferSelect) => new ProjectBranding(entity),
    )
  }

  @Query(() => ProjectBranding)
  @Authorized([RIGHTS.PROJECT_BRANDING_VIEW])
  async projectBranding(@Arg('id', () => Int) id: number): Promise<ProjectBranding> {
    const projectBrandingEntity = await dbFindProjectBrandingById(id)
    if (!projectBrandingEntity) {
      throw new LogError(`Project Branding with id: ${id} not found`)
    }
    return new ProjectBranding(projectBrandingEntity)
  }

  @Query(() => String, { nullable: true })
  @Authorized([RIGHTS.PROJECT_BRANDING_BANNER])
  async projectBrandingBanner(@Arg('alias', () => String) alias: string): Promise<string | null> {
    const result = await dbGetProjectLogoURL(alias)
    if (!result.success) {
      throw new LogError(`Project Branding with alias: ${alias} not found`)
    }
    return result.value
  }

  @Mutation(() => ProjectBranding, { nullable: true })
  @Authorized([RIGHTS.PROJECT_BRANDING_MUTATE])
  async upsertProjectBranding(
    @Arg('input') input: ProjectBrandingInput,
  ): Promise<ProjectBranding | null> {
    return new ProjectBranding(await dbUpsertProjectBranding(v.parse(projectBrandingSchema, input)))
  }

  @Mutation(() => Boolean)
  @Authorized([RIGHTS.PROJECT_BRANDING_MUTATE])
  async deleteProjectBranding(@Arg('id', () => ID) id: number): Promise<boolean> {
    try {
      await dbDeleteProjectBranding(id)
      return true
    } catch (err) {
      logger.error(err)
      return false
    }
  }

  @Query(() => Space)
  @Authorized([RIGHTS.LIST_HUMHUB_SPACES])
  async space(@Arg('id', () => ID) id: number): Promise<Space> {
    const humhub = HumHubClient.getInstance()
    if (!humhub) {
      throw new LogError('HumHub client not initialized')
    }

    const space = await humhub.space(id)
    if (!space) {
      throw new LogError(`Error requesting space with id: ${id} from HumHub`)
    }
    return new Space(space)
  }

  @Query(() => SpaceList)
  @Authorized([RIGHTS.LIST_HUMHUB_SPACES])
  async spaces(
    @Arg('page', () => Int, { defaultValue: 1 }) page: number,
    @Arg('limit', () => Int, { defaultValue: 20 }) limit: number,
  ): Promise<SpaceList> {
    const humhub = HumHubClient.getInstance()
    if (!humhub) {
      throw new LogError('HumHub client not initialized')
    }
    const spaces = await humhub.spaces(page, limit)
    if (!spaces) {
      throw new LogError('Error requesting spaces from HumHub')
    }
    return new SpaceList(spaces)
  }
}
