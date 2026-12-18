// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as database from 'database'
import { GradidoUnit, Uuid } from 'shared'
import { CONFIG } from '../../config'
import * as emails from '../../emails'
import * as logic from '../../logic'
import * as transactionLinkLogic from '../../logic/transactionLink.logic'
import { ApiClientCache } from '../ApiClientCache'
import * as bothSides from './bothSides'
import { processXComCompleteTransaction } from './senderSide'

// ⛔ spyOn, not mock.module: Bun cannot restore a module mock and core runs without --isolate.

const HOME = Uuid.parse('1c8d7e6f-5a4b-4c3d-9e2f-1a0b9c8d7e6f')
const PEER = Uuid.parse('7a2e4c90-1b5d-4f3a-8c6e-0d9b3f2a1e47')
const sender = {
  id: 7,
  gradidoId: Uuid.parse('4f9c1b2e-6d3a-4e8f-9b1c-2a7d5e0f3c61'),
  communityUuid: HOME,
  alias: 'bibi',
  firstName: 'Bibi',
  lastName: 'Bloxberg',
  language: 'de',
  emailContact: { email: 'bibi@example.org' },
}
const link = { id: 3, validUntil: new Date(Date.now() + 86_400_000) }
const client = {
  communityUuid: PEER,
  prepareSendCoins: async () => ({
    data: {
      alias: 'peter',
      gradidoId: '8e2b5c1d-3f4a-4b6c-9d7e-0a1b2c3d4e5f',
      communityUuid: PEER.toString(),
    },
    error: null,
  }),
  settleSendCoins: async () => ({ error: null }),
  emailTransactionReceived: async () => ({ status: 200 }),
}

let spies: { mockRestore: () => void }[] = []
let storeSpy: ReturnType<typeof spyOn<typeof logic, 'storeForeignUser'>>
let redeemSpy: ReturnType<typeof spyOn<typeof transactionLinkLogic, 'storeLinkAsRedeemed'>>
const enabled = CONFIG.FEDERATION_XCOM_SENDCOINS_ENABLED

beforeEach(() => {
  CONFIG.FEDERATION_XCOM_SENDCOINS_ENABLED = true
  storeSpy = spyOn(logic, 'storeForeignUser').mockResolvedValue({ success: true, value: 31 })
  redeemSpy = spyOn(transactionLinkLogic, 'storeLinkAsRedeemed').mockResolvedValue(
    undefined as never,
  )
  spies = [
    storeSpy,
    redeemSpy,
    spyOn(database, 'dbFindAuthenticatedForeignCommunityByIdentifier').mockResolvedValue({
      communityUuid: PEER,
      name: 'peer',
    } as never),
    spyOn(database, 'dbFindMemberAvatarTimestamp').mockResolvedValue(null),
    spyOn(database, 'countOpenPendingTransactions').mockResolvedValue(0),
    spyOn(database, 'dbInsertPendingTransaction').mockResolvedValue({ success: true, value: 1 }),
    spyOn(logic, 'calculateSenderBalance').mockResolvedValue({ success: true, value: {} } as never),
    spyOn(bothSides, 'mapToPendingTx').mockReturnValue({} as never),
    spyOn(bothSides, 'findPendingTransaction').mockResolvedValue({
      success: true,
      value: {},
    } as never),
    spyOn(bothSides, 'settlePendingTransaction').mockResolvedValue({ success: true, value: 5 }),
    spyOn(emails, 'sendTransactionLinkRedeemedEmail').mockResolvedValue(undefined as never),
    spyOn(ApiClientCache.getInstance(), 'get').mockReturnValue(client as never),
  ]
})
afterEach(() => {
  CONFIG.FEDERATION_XCOM_SENDCOINS_ENABLED = enabled
  for (const spy of spies) {
    spy.mockRestore()
  }
})

const payOutLink = () =>
  processXComCompleteTransaction(
    sender as never,
    PEER,
    'peter',
    GradidoUnit.fromString('20'),
    'Danke für die Suppe!',
    link as never,
  )

describe('processXComCompleteTransaction with a link', () => {
  it('marks the link redeemed by the row filed before the commit', async () => {
    expect(await payOutLink()).toBe(true)
    expect(storeSpy).toHaveBeenCalledTimes(1)
    expect(redeemSpy.mock.calls[0].slice(0, 2)).toEqual([link, 31])
  })

  it('files the row once more after the commit where it could not be filed before', async () => {
    storeSpy
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true, value: 32 })
    expect(await payOutLink()).toBe(true)
    expect(storeSpy).toHaveBeenCalledTimes(2)
    expect(redeemSpy.mock.calls[0].slice(0, 2)).toEqual([link, 32])
  })

  it('leaves the link open where the row still cannot be filed', async () => {
    storeSpy.mockResolvedValue({ success: false })
    expect(await payOutLink()).toBe(true)
    expect(storeSpy).toHaveBeenCalledTimes(2)
    expect(redeemSpy).not.toHaveBeenCalled()
  })
})
