import { AdminUpdateContributionArgs } from '@arg/AdminUpdateContributionArgs'
import { ContributionArgs } from '@arg/ContributionArgs'
import { Contribution, ContributionMessage, CreationGroupSelect } from 'database'
import { GradidoUnit } from 'shared'
import { EntityManager, FindOneOptions } from 'typeorm'
import { ContributionMessageArgs } from '@/graphql/arg/ContributionMessageArgs'
import { CreationGroup } from '@/graphql/model/CreationGroup'
import { attachContributionCreationGroups } from '@/graphql/resolver/util/attachContributionCreationGroups'
import { Context, getUserLegacy } from '@/server/context'
import { LogError } from '@/server/LogError'

import { AbstractUnconfirmedContributionRole } from './AbstractUnconfirmedContribution.role'
import { UnconfirmedContributionAdminRole } from './UnconfirmedContributionAdmin.role'
import { UnconfirmedContributionAdminAddMessageRole } from './UnconfirmedContributionAdminAddMessage.role'
import { UnconfirmedContributionUserRole } from './UnconfirmedContributionUser.role'
import { UnconfirmedContributionUserAddMessageRole } from './UnconfirmedContributionUserAddMessage.role'

export class UpdateUnconfirmedContributionContext {
  private oldMemoText: string
  /**
   *
   * @param id contribution id for update
   * @param input ContributionArgs or AdminUpdateContributionArgs depending on calling resolver function
   * @param context
   * @param imageChanges the member brings another picture of the contribution, or takes it away
   */
  public constructor(
    private id: number,
    private input: ContributionArgs | AdminUpdateContributionArgs | ContributionMessageArgs,
    private context: Context,
    private imageChanges = false,
  ) {
    if (!context.role || !context.user) {
      throw new LogError("context didn't contain role or user")
    }
  }

  public async run(transactionEntityManager?: EntityManager): Promise<{
    contribution: Contribution
    contributionMessage: ContributionMessage | undefined
    availableCreationSums: GradidoUnit[]
    createdByUserChangedByModerator: boolean
    contributionChanged: boolean
    /** the groups the member chose in the change; null where they stay */
    creationGroups: CreationGroupSelect[] | null
  }> {
    let createdByUserChangedByModerator = false
    if (!this.context.role) {
      throw new LogError("context didn't contain role")
    }
    const user = getUserLegacy(this.context)
    const options: FindOneOptions<Contribution> = { where: { id: this.id } }
    let contributionToUpdate: Contribution | null
    if (transactionEntityManager) {
      contributionToUpdate = await transactionEntityManager.findOne(Contribution, options)
    } else {
      contributionToUpdate = await Contribution.findOne(options)
    }
    if (!contributionToUpdate) {
      throw new LogError('Contribution not found', this.id)
    }
    this.oldMemoText = contributionToUpdate.memo

    // choose correct role
    let unconfirmedContributionRole: AbstractUnconfirmedContributionRole | null = null
    let userRole: UnconfirmedContributionUserRole | null = null
    if (this.input instanceof ContributionArgs) {
      const before: { id: number; creationGroups: CreationGroup[] } = {
        id: contributionToUpdate.id,
        creationGroups: [],
      }
      await attachContributionCreationGroups([before])
      userRole = new UnconfirmedContributionUserRole(
        contributionToUpdate,
        this.input,
        before.creationGroups,
        this.imageChanges,
      )
      unconfirmedContributionRole = userRole
    } else if (this.input instanceof AdminUpdateContributionArgs) {
      unconfirmedContributionRole = new UnconfirmedContributionAdminRole(
        contributionToUpdate,
        this.input,
        user,
      )

      if (unconfirmedContributionRole.isCreatedFromUser()) {
        createdByUserChangedByModerator = true
      }
    } else if (this.input instanceof ContributionMessageArgs) {
      if (contributionToUpdate.userId !== user.id) {
        unconfirmedContributionRole = new UnconfirmedContributionAdminAddMessageRole(
          contributionToUpdate,
          this.input,
        )
      } else {
        unconfirmedContributionRole = new UnconfirmedContributionUserAddMessageRole(
          contributionToUpdate,
          this.input,
        )
      }
    }
    if (!unconfirmedContributionRole) {
      throw new LogError("don't recognize input type, maybe not implemented yet?")
    }

    const contributionMessageBuilder = unconfirmedContributionRole.createContributionMessage()
    if (contributionMessageBuilder) {
      contributionMessageBuilder.setUser(user)
    }
    // run steps
    // all possible cases not to be true are thrown in the next function
    await unconfirmedContributionRole.checkAndUpdate(this.context)

    return {
      contribution: contributionToUpdate,
      contributionMessage: contributionMessageBuilder
        ? contributionMessageBuilder.build()
        : undefined,
      availableCreationSums: unconfirmedContributionRole.getAvailableCreationSums(),
      createdByUserChangedByModerator,
      contributionChanged: unconfirmedContributionRole.isChanged(),
      creationGroups: userRole?.getGroupsAfter() ?? null,
    }
  }

  public getOldMemo(): string {
    return this.oldMemoText
  }
}
