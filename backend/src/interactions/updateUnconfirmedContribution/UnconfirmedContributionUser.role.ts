import { ContributionsSelect, CreationGroupSelect, DbFullUser, DrizzleTransaction } from 'database'
import { ContributionMessageBuilder } from '@/data/ContributionMessage.builder'
import { ContributionArgs } from '@/graphql/arg/ContributionArgs'
import { ContributionStatus } from '@/graphql/enum/ContributionStatus'
import { LogError } from '@/server/LogError'
import { AbstractUnconfirmedContributionRole } from './AbstractUnconfirmedContribution.role'

/**
 * This role will be used for Users which want to edit there own contribution,
 * independent from there role, because the own contribution can only be edited in user role
 */
export class UnconfirmedContributionUserRole extends AbstractUnconfirmedContributionRole {
  /**
   * @param groupsBefore the contribution's groups before the change, for its record
   * @param groupsAfter the groups sent, as they resolve; null where none were sent: they stay
   */
  public constructor(
    contribution: ContributionsSelect,
    private updateData: ContributionArgs,
    private groupsBefore: CreationGroupSelect[],
    private groupsAfter: CreationGroupSelect[] | null,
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
    this.self.status = ContributionStatus.PENDING
    this.self.updatedAt = new Date()
    // null because updated by user them self
    this.self.updatedBy = null
    this.self.resubmissionAt = null
  }

  protected checkAuthorization(user: DbFullUser): AbstractUnconfirmedContributionRole {
    if (this.self.userId !== user.id) {
      throw new LogError('Can not update contribution of another user', this.self.id, user.id)
    }
    // only admins and moderators can update it when status is other than progress or pending
    const contributionStatus = this.self.status as ContributionStatus
    if (
      contributionStatus !== ContributionStatus.IN_PROGRESS &&
      contributionStatus !== ContributionStatus.PENDING
    ) {
      throw new LogError('Contribution can not be updated due to status', this.self.status)
    }
    // if a contribution was created from a moderator, user cannot edit it
    // TODO: rethink
    if (this.self.moderatorId) {
      throw new LogError('Cannot update contribution of moderator', this.self.id, user.id)
    }
    return this
  }

  protected async validate(clientTimezoneOffset: number, tx: DrizzleTransaction): Promise<void> {
    await super.validate(clientTimezoneOffset, tx)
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

  // the record of the change holds the groups before it as well, a change of them alone too
  public createContributionMessage(): ContributionMessageBuilder | undefined {
    const builder = super.createContributionMessage()
    if (builder) {
      return builder.setHistoryType(this.self, this.groupsBefore).setIsModerator(false)
    }
  }
}
