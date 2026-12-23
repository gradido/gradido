import { Decay, GradidoUnit, TransactionTypeId, Uuid } from 'shared'
import { drizzleDb } from '../../AppDatabase'
import { User } from '../../entity'
import {
  dbInsertTransactions,
  dbSelectLastTransaction,
  dbUpdateLinkedTransactionId,
} from '../../queries/transactions'
import { dbUpsertForeignUser } from '../../queries/user'
import { TransactionInsert } from '../../schemas/drizzle.schema'
import { SeedUserRef, seedUserRefOf } from './user'

/**
 * A transfer between two members of this community: a SEND row with the amount negative and a
 * RECEIVE row with it positive, as the server books them, that name each other. Each is built on
 * the last booking of its member.
 *
 * ⚠️ Seed a member's bookings in CHRONOLOGICAL order, see foreignReceive. And the sender needs the
 * amount on that date, after decay: a seed that spends what nobody has throws here, not at some
 * later booking of theirs, where decay refuses the negative balance without saying why.
 */
export async function transferGradidos(
  sendUser: User,
  recipientUser: User,
  amount: GradidoUnit,
  memo: string,
  balanceDate: Date,
): Promise<[SeedTransfer, SeedTransfer]> {
  return drizzleDb().transaction(async (tx) => {
    const sender = seedUserRefOf(sendUser)
    const recipient = seedUserRefOf(recipientUser)
    const send = bookingRow(
      amount.negated(),
      memo,
      sender,
      recipient,
      TransactionTypeId.SEND,
      balanceDate,
      await dbSelectLastTransaction(sendUser.id, tx),
    )
    if (send.balance.isNegative()) {
      throw new Error(
        `${sender.name} cannot send ${amount.toString(2)} GDD on ${balanceDate.toISOString()}: ` +
          `the balance would be ${send.balance.toString(2)}`,
      )
    }
    const receive = bookingRow(
      amount,
      memo,
      recipient,
      sender,
      TransactionTypeId.RECEIVE,
      balanceDate,
      await dbSelectLastTransaction(recipientUser.id, tx),
    )
    const [sendId, receiveId] = await dbInsertTransactions([send, receive], tx)
    await dbUpdateLinkedTransactionId(sendId, receiveId, tx)
    await dbUpdateLinkedTransactionId(receiveId, sendId, tx)
    return [
      { ...send, id: sendId, linkedTransactionId: receiveId },
      { ...receive, id: receiveId, linkedTransactionId: sendId },
    ]
  })
}

/** A row of a transfer as transferGradidos writes it, with both ids known. */
export type SeedTransfer = TransactionInsert & { id: number; linkedTransactionId: number }

/** What a booking builds on: the last one of its member. */
export interface LastBooking {
  id: number
  balance: GradidoUnit
  balanceDate: Date
}

/** One `transactions` row, built on the member's last booking. */
export function bookingRow(
  amount: GradidoUnit,
  memo: string,
  user: SeedUserRef,
  // the counterparty as the row names them: a member of another community has no id here, and
  // not always a name
  linkedUser: Omit<SeedUserRef, 'id' | 'name'> & { id: number | null; name: string | null },
  type: TransactionTypeId,
  balanceDate: Date,
  lastBooking: LastBooking | null,
  creationDate?: Date | null,
): TransactionInsert {
  let newBalance = new GradidoUnit(0n)
  let decay: Decay | null = null
  if (lastBooking) {
    decay = lastBooking.balance.calculateDecay(lastBooking.balanceDate, balanceDate)
    newBalance = decay.balance
  }
  const row: TransactionInsert = {
    typeId: type,
    memo,
    userId: user.id,
    userGradidoId: user.gradidoId,
    userName: user.name,
    userCommunityUuid: user.communityUuid,
    linkedUserId: linkedUser.id,
    linkedUserGradidoId: linkedUser.gradidoId,
    linkedUserName: linkedUser.name,
    linkedUserCommunityUuid: linkedUser.communityUuid,
    previous: lastBooking ? lastBooking.id : null,
    amount,
    balance: newBalance.add(amount),
    balanceDate,
    decay: decay ? decay.decay : new GradidoUnit(0n),
    decayStart: decay ? decay.start : null,
  }
  if (creationDate) {
    row.creationDate = creationDate
  }
  return row
}

/**
 * A booking with a member of ANOTHER community, the way the federation writes it: first the
 * `users` row it files for them (storeForeignUser), then the booking that carries its id, the
 * uuid pair and the alias as the name.
 *
 * `transferGradidos` cannot do this -- it takes two local `User` entities.
 *
 * ⚠️ Seed a member's bookings in CHRONOLOGICAL order, as with every factory here: the
 * balance comes from their last booking and the decay is computed between the two dates,
 * and decay does not run backwards -- an earlier date than the previous one throws.
 *
 * A pair that is on file already keeps its row and takes the alias given.
 */
export async function foreignReceive(
  user: User,
  counterparty: { communityUuid: Uuid; gradidoID: Uuid; alias: string },
  balanceDate: Date,
  amount: GradidoUnit = new GradidoUnit(10000n),
): Promise<TransactionInsert & { id: number }> {
  return drizzleDb().transaction(async (tx) => {
    const stored = await dbUpsertForeignUser(
      {
        communityUuid: counterparty.communityUuid,
        gradidoId: counterparty.gradidoID,
        alias: counterparty.alias,
      },
      tx,
    )
    if (!stored.success) {
      throw stored.error
    }
    const row = bookingRow(
      amount,
      'from afar',
      seedUserRefOf(user),
      {
        id: stored.value,
        gradidoId: counterparty.gradidoID,
        communityUuid: counterparty.communityUuid,
        name: counterparty.alias,
      },
      TransactionTypeId.RECEIVE,
      balanceDate,
      await dbSelectLastTransaction(user.id, tx),
    )
    const [id] = await dbInsertTransactions([row], tx)
    return { ...row, id }
  })
}

export async function createTransaction(
  amount: GradidoUnit,
  memo: string,
  user: User,
  linkedUser: User,
  type: TransactionTypeId,
  balanceDate: Date,
  creationDate?: Date,
): Promise<TransactionInsert & { id: number }> {
  const row = bookingRow(
    amount,
    memo,
    seedUserRefOf(user),
    seedUserRefOf(linkedUser),
    type,
    balanceDate,
    await dbSelectLastTransaction(user.id),
    creationDate,
  )
  const [id] = await dbInsertTransactions([row])
  return { ...row, id }
}
