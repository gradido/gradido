// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import * as database from 'database'
import { GradidoUnit, Uuid } from 'shared'
import { CONFIG } from '../../config'
import * as emails from '../../emails'
import * as logic from '../../logic'
import { ApiClientCache } from '../ApiClientCache'
import { CrossCommunityError, CrossCommunityErrorType } from '../errorTypes'
import * as bothSides from './bothSides'
import { processXComCompleteTransaction } from './senderSide'

// ⛔ spyOn, not mock.module: Bun cannot restore a module mock and core runs without --isolate.

const HOME = Uuid.parse('1c8d7e6f-5a4b-4c3d-9e2f-1a0b9c8d7e6f')
const PEER = Uuid.parse('7a2e4c90-1b5d-4f3a-8c6e-0d9b3f2a1e47')
const CREATED_AT = new Date('2026-01-01T00:00:00.000Z')
const AMOUNT = GradidoUnit.fromString('20')
const MEMO = 'Danke für die Suppe!'
const sender: database.DbUser = {
  id: 7,
  foreign: false,
  gradidoId: Uuid.parse('4f9c1b2e-6d3a-4e8f-9b1c-2a7d5e0f3c61'),
  communityUuid: HOME,
  alias: 'bibi',
  emailId: 7,
  firstName: 'Bibi',
  lastName: 'Bloxberg',
  gmsPublishName: 0,
  humhubPublishName: 0,
  deletedAt: null,
  password: 0n,
  passwordEncryptionType: 0,
  createdAt: CREATED_AT,
  language: 'de',
  referrerId: null,
  contributionLinkId: null,
  hideAmountGdd: false,
  hideAmountGdt: false,
  gmsAllowed: false,
  location: null,
  gmsPublishLocation: 1,
  aboutMe: null,
  avatarVisibleToMembers: true,
  creationAllowed: true,
  firstCreationStatus: null,
  transfersInChat: true,
  gmsRegistered: false,
  gmsRegisteredAt: null,
  humhubAllowed: false,
  accountState: database.AccountState.ACTIVATED,
  gender: null,
  salutation: null,
  creaSignature: null,
  emailContact: {
    id: 7,
    type: 'EMAIL',
    userId: 7,
    email: 'bibi@example.org',
    emailVerificationCode: null,
    changeVetoCode: null,
    emailOptInTypeId: 0,
    emailResendCount: 0,
    emailChecked: true,
    gmsPublishEmail: false,
    countryCode: null,
    phone: null,
    gmsPublishPhone: 0,
    createdAt: CREATED_AT,
    updatedAt: null,
    deletedAt: null,
  },
}
const link: database.TransactionLinksSelect = {
  id: 3,
  userId: sender.id,
  amountLegacy: null,
  amount: AMOUNT,
  holdAvailableAmountLegacy: null,
  holdAvailableAmount: AMOUNT,
  memo: MEMO,
  code: 'a1f9c2d41b7e19981fa0d001',
  createdAt: CREATED_AT,
  deletedAt: null,
  validUntil: new Date(Date.now() + 86_400_000),
  redeemedAt: null,
  redeemedBy: null,
}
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
  revertSendCoins: mock(async (): Promise<{ error: unknown }> => ({ error: null })),
  revertSettledSendCoins: mock(async (): Promise<{ error: unknown }> => ({ error: null })),
}

let spies: { mockRestore: () => void }[] = []
let storeSpy: ReturnType<typeof spyOn<typeof logic, 'storeForeignUser'>>
let mapSpy: ReturnType<typeof spyOn<typeof bothSides, 'mapToPendingTx'>>
let insertSpy: ReturnType<typeof spyOn<typeof database, 'dbInsertPendingTransaction'>>
let settleSpy: ReturnType<typeof spyOn<typeof bothSides, 'settlePendingTransaction'>>
let removeLargeSpy: ReturnType<typeof spyOn<typeof logic, 'removeLargeThankYouGreetingPicture'>>
const enabled = CONFIG.FEDERATION_XCOM_SENDCOINS_ENABLED

beforeEach(() => {
  CONFIG.FEDERATION_XCOM_SENDCOINS_ENABLED = true
  client.revertSendCoins.mockClear()
  client.revertSettledSendCoins.mockClear()
  storeSpy = spyOn(logic, 'storeForeignUser').mockResolvedValue({ success: true, value: 31 })
  mapSpy = spyOn(bothSides, 'mapToPendingTx').mockReturnValue({} as never)
  insertSpy = spyOn(database, 'dbInsertPendingTransaction').mockResolvedValue({
    success: true,
    value: 1,
  })
  settleSpy = spyOn(bothSides, 'settlePendingTransaction').mockResolvedValue({
    success: true,
    value: 5,
  })
  removeLargeSpy = spyOn(logic, 'removeLargeThankYouGreetingPicture').mockResolvedValue(false)
  spies = [
    storeSpy,
    mapSpy,
    insertSpy,
    settleSpy,
    removeLargeSpy,
    spyOn(database, 'dbFindAuthenticatedForeignCommunityByIdentifier').mockResolvedValue({
      communityUuid: PEER,
      name: 'peer',
    } as never),
    spyOn(database, 'dbFindMemberAvatarTimestamp').mockResolvedValue(null),
    spyOn(database, 'countOpenPendingTransactions').mockResolvedValue(0),
    spyOn(logic, 'calculateSenderBalance').mockResolvedValue({ success: true, value: {} } as never),
    spyOn(bothSides, 'findPendingTransaction').mockResolvedValue({
      success: true,
      value: {},
    } as never),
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

function send(transactionLink?: database.TransactionLinksSelect) {
  return processXComCompleteTransaction(sender, PEER, 'peter', AMOUNT, MEMO, transactionLink)
}

describe('processXComCompleteTransaction without a link', () => {
  it('reverts the other side and books nothing where the recipient could not be stored', async () => {
    storeSpy.mockResolvedValue({ success: false, error: new Error('alias taken') })
    await expect(send()).rejects.toThrow('Transaction failed!')
    expect(insertSpy).not.toHaveBeenCalled()
    expect(client.revertSendCoins).toHaveBeenCalledTimes(1)
    expect(settleSpy).not.toHaveBeenCalled()
  })

  it('asks again for a revert the other side answered with an error', async () => {
    storeSpy.mockResolvedValue({ success: false, error: new Error('alias taken') })
    client.revertSendCoins.mockResolvedValueOnce({ error: { status: 500 } })
    await expect(send()).rejects.toThrow('Transaction failed!')
    expect(client.revertSendCoins).toHaveBeenCalledTimes(2)
  })

  it('asks again for a revert of the settled booking the other side answered with an error', async () => {
    settleSpy.mockResolvedValue({
      success: false,
      error: new CrossCommunityError(CrossCommunityErrorType.insertTxFailed, 'not booked'),
    })
    client.revertSettledSendCoins.mockResolvedValueOnce({ error: { status: 500 } })
    await expect(send()).rejects.toThrow('Transaction failed!')
    expect(client.revertSettledSendCoins).toHaveBeenCalledTimes(2)
  })
})

describe('processXComCompleteTransaction with a link', () => {
  it('names the recipient by their row on the pending row, which settles the link with it', async () => {
    expect(await send(link)).toBe(true)
    // the fifth argument is the linked user's id: settlePendingTransaction redeems the link by it
    expect(mapSpy.mock.calls[0][4]).toBe(31)
    expect(settleSpy).toHaveBeenCalledTimes(1)
    expect(removeLargeSpy).toHaveBeenCalledWith(link.code)
  })

  it('pays nothing out where no row of the recipient could be filed', async () => {
    storeSpy.mockResolvedValue({ success: false, error: new Error('alias taken') })
    await expect(send(link)).rejects.toThrow('Transaction failed!')
    expect(insertSpy).not.toHaveBeenCalled()
    expect(client.revertSendCoins).toHaveBeenCalled()
    expect(settleSpy).not.toHaveBeenCalled()
  })

  it('reverts the other side where the link could not be settled with the booking', async () => {
    settleSpy.mockResolvedValue({
      success: false,
      error: new CrossCommunityError(CrossCommunityErrorType.transactionLinkNotOpen, 'gone'),
    })
    await expect(send(link)).rejects.toThrow('Transaction failed!')
    expect(client.revertSettledSendCoins).toHaveBeenCalled()
    expect(removeLargeSpy).not.toHaveBeenCalled()
  })
})
