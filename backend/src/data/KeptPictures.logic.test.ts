// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { keptPictureSubjectOf } from './KeptPictures.logic'

describe('keptPictureSubjectOf', () => {
  it('names the person by the pair', () => {
    const gradidoId = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    const communityUuid = Uuid.parse('11111111-1111-4111-8111-111111111111')
    expect(keptPictureSubjectOf(gradidoId, communityUuid)).toEqual({ communityUuid, gradidoId })
  })
})
