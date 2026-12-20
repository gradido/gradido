import { GradidoUnit, PendingTransactionState, TransactionTypeId } from 'shared'
import { User as DbUser } from '../..'
import { dbInsertPendingTransaction } from '../../queries/pendingTransactions'

export async function pendingTransactionFactory(
  sender: DbUser,
  receiver: DbUser,
  amount: GradidoUnit,
  memo: string,
  state: PendingTransactionState,
) {
  await dbInsertPendingTransaction({
    state,
    typeId: TransactionTypeId.SEND,
    memo,
    amount,
    balance: new GradidoUnit(0n),
    decay: new GradidoUnit(0n),
    userId: sender.id,
    userGradidoId: sender.gradidoID,
    userCommunityUuid: sender.communityUuid!,
    linkedUserId: receiver.id,
    linkedUserGradidoId: receiver.gradidoID,
    linkedUserCommunityUuid: receiver.communityUuid!,
  })
}
