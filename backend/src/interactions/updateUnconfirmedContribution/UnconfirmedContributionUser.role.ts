import { Contribution, CreationGroupSelect, User } from 'database'
import { ContributionMessageBuilder } from '@/data/ContributionMessage.builder'
import { ContributionArgs } from '@/graphql/arg/ContributionArgs'
import { ContributionStatus } from '@/graphql/enum/ContributionStatus'
import { resolveContributionCreationGroups } from '@/graphql/resolver/util/contributionCreationGroups'
import { LogError } from '@/server/LogError'
import { AbstractUnconfirmedContributionRole } from './AbstractUnconfirmedContribution.role'

/**
 * This role will be used for Users which want to edit there own contribution,
 * independent from there role, because the own contribution can only be edited in user role
 */
export class UnconfirmedContributionUserRole extends AbstractUnconfirmedContributionRole {
  // the groups sent, as they resolve; null where none were sent: they stay
  private groupsAfter: CreationGroupSelect[] | null = null

  /** @param groupsBefore the contribution's groups before the change, for its record */
  public constructor(
    contribution: Contribution,
    private updateData: ContributionArgs,
    private groupsBefore: { id: number; tag: string }[],
    private imageChanges: boolean,
  ) {
    super(contribution, updateData.amount, new Date(updateData.contributionDate))
    this.logger.debug('use UnconfirmedContributionUserRole')
  }

  protected update(): void {
    this.self.amount = this.updateData.amount
    this.self.memo = this.updateData.memo
    this.self.fileLink = this.fileLinkAfter()
    this.self.contributionDate = new Date(this.updateData.contributionDate)
    this.self.contributionStatus = ContributionStatus.PENDING
    this.self.updatedAt = new Date()
    // null because updated by user them self
    this.self.updatedBy = null
    this.self.resubmissionAt = null
  }

  protected checkAuthorization(user: User): AbstractUnconfirmedContributionRole {
    if (this.self.userId !== user.id) {
      throw new LogError('Can not update contribution of another user', this.self.id, user.id)
    }
    // only admins and moderators can update it when status is other than progress or pending
    const contributionStatus = this.self.contributionStatus as ContributionStatus
    if (
      contributionStatus !== ContributionStatus.IN_PROGRESS &&
      contributionStatus !== ContributionStatus.PENDING
    ) {
      throw new LogError(
        'Contribution can not be updated due to status',
        this.self.contributionStatus,
      )
    }
    // if a contribution was created from a moderator, user cannot edit it
    // TODO: rethink
    if (this.self.moderatorId) {
      throw new LogError('Cannot update contribution of moderator', this.self.id, user.id)
    }
    return this
  }

  protected async validate(clientTimezoneOffset: number): Promise<void> {
    await super.validate(clientTimezoneOffset)
    const sent = this.updateData.creationGroupIds
    this.groupsAfter = sent ? await resolveContributionCreationGroups(sent) : null
    // creation date is currently not changeable
    if (
      this.self.memo === this.updateData.memo &&
      this.self.amount.comparedTo(this.updateData.amount) === 0n &&
      this.self.contributionDate.getTime() === new Date(this.updatedCreationDate).getTime() &&
      this.self.fileLink === this.fileLinkAfter() &&
      !this.imageChanges &&
      !this.groupsChanged()
    ) {
      throw new LogError("the contribution wasn't changed at all")
    }
  }

  // not sent, it stays
  private fileLinkAfter(): string | null {
    const { fileLink } = this.updateData
    return fileLink === undefined ? this.self.fileLink : fileLink
  }

  private groupsChanged(): boolean {
    if (!this.groupsAfter) {
      return false
    }
    const before = new Set(this.groupsBefore.map(({ id }) => id))
    return (
      this.groupsAfter.length !== before.size || this.groupsAfter.some(({ id }) => !before.has(id))
    )
  }

  /** The groups the contribution is to belong to after the change; null: they stay. */
  public getGroupsAfter(): CreationGroupSelect[] | null {
    return this.groupsAfter
  }

  // the record of the change holds the groups before it as well, a change of them alone too
  public createContributionMessage(): ContributionMessageBuilder | undefined {
    const builder = super.createContributionMessage()
    if (builder) {
      return builder.setHistoryType(this.self, this.groupsBefore).setIsModerator(false)
    }
  }
}
