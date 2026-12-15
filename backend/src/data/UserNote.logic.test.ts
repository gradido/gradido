// AI-GENERATED — not an architecture reference
import { Uuid } from 'shared'
import { isEmptyNote, userNoteEntryOf, userNoteSubjectOf } from './UserNote.logic'

const COMMUNITY = Uuid.parse('11111111-1111-4111-8111-111111111111')
const ANNA = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const CAFE = Uuid.parse('cafecafe-cafe-4afe-8afe-cafecafecafe')

describe('userNoteSubjectOf', () => {
  it('names a person by their community and gradido id', () => {
    expect(userNoteSubjectOf({ member: { gradidoID: ANNA } }, COMMUNITY)).toEqual({
      kind: 'member',
      communityUuid: COMMUNITY,
      uuid: ANNA,
    })
  })

  it('names a group by its uuid alone, whatever community it is handed', () => {
    expect(userNoteSubjectOf({ groupUuid: CAFE }, COMMUNITY)).toEqual({
      kind: 'group',
      communityUuid: Uuid.NIL,
      uuid: CAFE,
    })
  })

  it('refuses an input that names neither a person nor a group', () => {
    expect(userNoteSubjectOf({}, COMMUNITY)).toBeNull()
    expect(userNoteSubjectOf({ member: null, groupUuid: null }, COMMUNITY)).toBeNull()
  })

  it('refuses an input that names both', () => {
    expect(
      userNoteSubjectOf({ member: { gradidoID: ANNA }, groupUuid: CAFE }, COMMUNITY),
    ).toBeNull()
  })
})

describe('isEmptyNote', () => {
  it('takes a note of nothing but whitespace for empty', () => {
    expect(isEmptyNote('')).toBe(true)
    expect(isEmptyNote('  \n\t ')).toBe(true)
  })

  it('takes a note with words for a note', () => {
    expect(isEmptyNote(' Anna ')).toBe(false)
  })
})

describe('userNoteEntryOf', () => {
  const at = new Date('2026-10-27T10:00:00.000Z')

  it('names a person by the pair, and nothing of a group', () => {
    expect(
      userNoteEntryOf({
        userId: 1,
        subjectKind: 'member',
        subjectCommunityUuid: COMMUNITY,
        subjectUuid: ANNA,
        note: 'Anna Sonnenberg',
        createdAt: at,
        updatedAt: at,
      }),
    ).toEqual({
      communityUuid: COMMUNITY.toString(),
      gradidoID: ANNA.toString(),
      groupUuid: null,
      note: 'Anna Sonnenberg',
    })
  })

  it('names a group by its uuid, and nothing of a person', () => {
    expect(
      userNoteEntryOf({
        userId: 1,
        subjectKind: 'group',
        subjectCommunityUuid: Uuid.NIL,
        subjectUuid: CAFE,
        note: 'Samstags',
        createdAt: at,
        updatedAt: at,
      }),
    ).toEqual({
      communityUuid: null,
      gradidoID: null,
      groupUuid: CAFE.toString(),
      note: 'Samstags',
    })
  })
})
