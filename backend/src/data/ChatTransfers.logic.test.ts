// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { transferPersonKey } from './ChatTransfers.logic'

const HOME = Uuid.parse('11111111-1111-4111-8111-111111111111')
const LENA = { communityUuid: HOME, gradidoId: Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') }
const MAX = { communityUuid: HOME, gradidoId: Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') }
const shouting = (pair: { communityUuid: Uuid; gradidoId: Uuid }) => ({
  communityUuid: Uuid.parse(pair.communityUuid.toString().toUpperCase()),
  gradidoId: Uuid.parse(pair.gradidoId.toString().toUpperCase()),
})

describe('transferPersonKey', () => {
  it('is one key for one person, however the pair is spelled', () => {
    expect(transferPersonKey(shouting(LENA))).toBe(transferPersonKey(LENA))
    expect(transferPersonKey(MAX)).not.toBe(transferPersonKey(LENA))
  })
})
