import { AdminUpdateContributionArgs } from '@arg/AdminUpdateContributionArgs'
import { ContributionArgs } from '@arg/ContributionArgs'
import {
  ContributionsSelect,
  CreationGroupSelect,
  DrizzleTransaction,
  dbLockContribution,
  dbSelectContributionCreationGroups,
} from 'database'
import { NewContributionMessage } from '@/data/ContributionMessage.builder'
import { ContributionMessageArgs } from '@/graphql/arg/ContributionMessageArgs'
import { Context, getUser } from '@/server/context'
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
   * @param creationGroups the groups the member chose in the change; null where they stay. Resolved
   * by the caller: inside the transaction that could take a second connection of the pool
   * @param imageChanges the member brings another picture of the contribution, or takes it away
   */
  public constructor(
    private id: number,
    private input: ContributionArgs | AdminUpdateContributionArgs | ContributionMessageArgs,
    private context: Context,
    private creationGroups: CreationGroupSelect[] | null = null,
    private imageChanges = false,
  ) {
    if (!context.role || !context.user) {
      throw new LogError("context didn't contain role or user")
    }
  }

  /**
   * Locks the contribution, so it is the first call in the transaction `tx`, and the
   * caller writes the change in the same one.
   */
  public async run(tx: DrizzleTransaction): Promise<{
    contribution: ContributionsSelect
    contributionMessage: NewContributionMessage | undefined
    createdByUserChangedByModerator: boolean
    contributionChanged: boolean
  }> {
    let createdByUserChangedByModerator = false
    if (!this.context.role) {
      throw new LogError("context didn't contain role")
    }
    const user = getUser(this.context)
    const contributionToUpdate = await dbLockContribution(this.id, tx)
    if (!contributionToUpdate) {
      throw new LogError('Contribution not found', this.id)
    }
    this.oldMemoText = contributionToUpdate.memo

    // choose correct role
    let unconfirmedContributionRole: AbstractUnconfirmedContributionRole | null = null
    if (this.input instanceof ContributionArgs) {
      const before = await dbSelectContributionCreationGroups([contributionToUpdate.id], tx)
      unconfirmedContributionRole = new UnconfirmedContributionUserRole(
        contributionToUpdate,
        this.input,
        before.map(({ creationGroup }) => creationGroup),
        this.creationGroups,
        this.imageChanges,
      )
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
    // run steps
    // all possible cases not to be true are thrown in the next function
    await unconfirmedContributionRole.checkAndUpdate(this.context, tx)

    return {
      contribution: contributionToUpdate,
      contributionMessage: contributionMessageBuilder?.build(user.id),
      createdByUserChangedByModerator,
      contributionChanged: unconfirmedContributionRole.isChanged(),
    }
  }

  public getOldMemo(): string {
    return this.oldMemoText
  }
}
