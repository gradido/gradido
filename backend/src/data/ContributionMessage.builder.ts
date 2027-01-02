import { ContributionMessageSelect, ContributionsSelect } from 'database'

import { ContributionMessageType } from '@/graphql/enum/ContributionMessageType'

/** A message of a contribution's thread before it is stored: all but the id the database gives it. */
export type NewContributionMessage = Omit<ContributionMessageSelect, 'id'>

/** Builds a message on a contribution: the record of its change, until another type is set. */
export class ContributionMessageBuilder {
  private contributionId: number
  private message: string
  private type: ContributionMessageType
  private isModerator = false
  private aiModel: string | null = null

  constructor(contribution: ContributionsSelect) {
    this.contributionId = contribution.id
    this.setHistoryType(contribution)
  }

  public build(userId: number): NewContributionMessage {
    return {
      contributionId: this.contributionId,
      userId,
      message: this.message,
      type: this.type,
      isModerator: this.isModerator,
      aiModel: this.aiModel,
      createdAt: new Date(),
      updatedAt: null,
      deletedAt: null,
      deletedBy: null,
    }
  }

  /**
   * set contribution message type to history and create message from contribution: its date,
   * words and amount before the change, with `groups` its groups then as a fourth part, each as
   * `#tag`, empty for none (messageParts in shared reads both forms)
   * @returns ContributionMessageBuilder for chaining function calls
   */
  public setHistoryType(contribution: ContributionsSelect, groups?: { tag: string }[]): this {
    const changeMessage = `${contribution.contributionDate.toString()}
    ---
    ${contribution.memo}
    ---
    ${contribution.amount.toString()}`
    this.message = groups
      ? `${changeMessage}
    ---
    ${groups.map(({ tag }) => `#${tag}`).join(' ')}`
      : changeMessage
    this.type = ContributionMessageType.HISTORY
    return this
  }

  public setMessageAndType(message: string, type: ContributionMessageType): this {
    this.message = message
    this.type = type
    return this
  }

  public setIsModerator(value: boolean): this {
    this.isModerator = value
    return this
  }

  public setAiModel(aiModel: string | null): this {
    this.aiModel = aiModel
    return this
  }
}
