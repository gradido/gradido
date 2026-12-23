// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as database from 'database'
import { PendingTransactionSelect } from 'database'
import { TransactionRollbackError } from 'drizzle-orm'
import { Mutex } from 'redis-semaphore'
import { TransactionTypeId } from 'shared'
import { CrossCommunityErrorType } from '../errorTypes'
import { settlePendingTransaction } from './bothSides'

// ⛔ spyOn, not mock.module: Bun cannot restore a module mock and core runs without --isolate.

const balanceDate = new Date('2026-12-18T10:00:00.000Z')
// the sender's row of a link paid out to a member of another community, filed there as row 31
const pendingSend = (overrides: Partial<PendingTransactionSelect> = {}) =>
  ({
    id: 9,
    typeId: TransactionTypeId.SEND,
    userId: 7,
    previous: null,
    transactionLinkId: 3,
    linkedUserId: 31,
    balanceDate,
    ...overrides,
  }) as PendingTransactionSelect

// a database transaction that rolls back as drizzle's does: by throwing
const dbTx = {
  rollback: () => {
    throw new TransactionRollbackError()
  },
}

let spies: { mockRestore: () => void }[] = []
let redeemSpy: ReturnType<typeof spyOn<typeof database, 'dbTransactionLinkRedeemed'>>
let settledSpy: ReturnType<typeof spyOn<typeof database, 'dbUpdatePendingTransactionState'>>
let releaseSpy: ReturnType<typeof spyOn<Mutex, 'release'>>

beforeEach(() => {
  redeemSpy = spyOn(database, 'dbTransactionLinkRedeemed').mockResolvedValue(1)
  settledSpy = spyOn(database, 'dbUpdatePendingTransactionState').mockResolvedValue(
    undefined as never,
  )
  releaseSpy = spyOn(Mutex.prototype, 'release').mockResolvedValue(undefined)
  spies = [
    redeemSpy,
    settledSpy,
    releaseSpy,
    spyOn(Mutex.prototype, 'acquire').mockResolvedValue(undefined),
    spyOn(database.AppDatabase, 'getInstance').mockReturnValue({
      getRedisClient: () => ({}),
    } as never),
    spyOn(database, 'drizzleDb').mockReturnValue({
      transaction: async (work: (tx: unknown) => Promise<unknown>) => work(dbTx),
    } as never),
    spyOn(database, 'countOpenPendingTransactions').mockResolvedValue(0),
    spyOn(database, 'dbGetLastTransactionIdForUser').mockResolvedValue(null),
    spyOn(database, 'dbInsertTransaction').mockResolvedValue({ success: true, value: 5 } as never),
  ]
})
afterEach(() => {
  for (const spy of spies) {
    spy.mockRestore()
  }
})

describe('settlePendingTransaction of a link paid out to another community', () => {
  it('redeems the link by the recipient row, together with the booking', async () => {
    expect(await settlePendingTransaction(pendingSend())).toEqual({ success: true, value: 5 })
    expect(redeemSpy).toHaveBeenCalledWith(3, 31, balanceDate, dbTx)
    expect(settledSpy).toHaveBeenCalled()
  })

  it('rolls the booking back where the link is no longer open', async () => {
    redeemSpy.mockResolvedValue(0)
    const result = await settlePendingTransaction(pendingSend())
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.type).toBe(CrossCommunityErrorType.transactionLinkNotOpen)
    }
    expect(settledSpy).not.toHaveBeenCalled()
    expect(releaseSpy).toHaveBeenCalled()
  })

  it('rolls the booking back where there is no recipient row to redeem it by', async () => {
    const result = await settlePendingTransaction(pendingSend({ linkedUserId: null }))
    expect(result.success).toBe(false)
    expect(redeemSpy).not.toHaveBeenCalled()
    expect(settledSpy).not.toHaveBeenCalled()
  })

  // the number on a received row is the link id the OTHER server gave its link
  it('leaves the links of this server alone on the recipient side', async () => {
    const receive = pendingSend({ typeId: TransactionTypeId.RECEIVE })
    expect(await settlePendingTransaction(receive)).toEqual({ success: true, value: 5 })
    expect(redeemSpy).not.toHaveBeenCalled()
  })
})
