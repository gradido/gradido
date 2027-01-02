import { ContributionsSelect, contributionsRepro, DrizzleTransaction } from 'database'
import { GradidoUnit } from 'shared'
import { updateCreations, validateContribution } from '@/graphql/resolver/util/creations'
import { LogError } from '@/server/LogError'

export class ContributionLogic {
  // how much gradido can be still created
  private availableCreationSums?: GradidoUnit[]
  public constructor(private self: ContributionsSelect) {}

  /**
   * retrieve from db and return available creation sums array
   * @param clientTimezoneOffset
   * @param putThisBack if true, amount from this contribution will be added back to the availableCreationSums array,
   *                    as if this creation wasn't part of it, used for update contribution
   * @param tx the transaction the caller is in, if any
   * @returns
   */
  public async getAvailableCreationSums(
    clientTimezoneOffset: number,
    putThisBack = false,
    tx?: DrizzleTransaction,
  ): Promise<GradidoUnit[]> {
    // TODO: move code from updateCreations inside this function/class
    this.availableCreationSums = await contributionsRepro().openCreationSums(
      this.self.userId,
      clientTimezoneOffset,
      true,
      tx,
    )
    if (putThisBack) {
      this.availableCreationSums = updateCreations(
        this.availableCreationSums,
        this.self,
        clientTimezoneOffset,
      )
    }
    return this.availableCreationSums
  }

  public checkAvailableCreationSumsNotExceeded(
    amount: GradidoUnit,
    creationDate: Date,
    clientTimezoneOffset: number,
  ): void {
    if (!this.availableCreationSums) {
      throw new LogError(
        'missing available creation sums, please call getAvailableCreationSums first',
      )
    }
    // all possible cases not to be true are thrown in this function
    validateContribution(this.availableCreationSums, amount, creationDate, clientTimezoneOffset)
  }
}
