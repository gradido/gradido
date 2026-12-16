// AI-GENERATED — not an architecture reference
import type { UserNoteSelect, UserNoteSubject } from 'database'
import { Uuid } from 'shared'

/**
 * How many of a member's own notes one HTTP request may read or write -- userNote, setUserNote,
 * and userNotes counted as one: a document may repeat a field under any number of aliases
 * (RequestBudget). The wallet asks for one at a time.
 */
export const USER_NOTES_MAX_PER_REQUEST = 5

/** What a note input names: a person by the pair the wallet holds, or a group by its uuid. */
export interface UserNoteAbout {
  member?: { gradidoID: Uuid } | null
  groupUuid?: Uuid | null
}

/**
 * The subject a note input names, as the table keeps it (UserNoteSubject): a person by their
 * community and gradido id, a group by its uuid with the nil uuid as community.
 *
 * `memberCommunityUuid` is the person's community, already resolved (resolveCommunityUuid); it is
 * not read for a group.
 *
 * Null where the input names neither or both: a request that does not say what its note is about
 * is refused, not guessed.
 */
export const userNoteSubjectOf = (
  about: UserNoteAbout,
  memberCommunityUuid: Uuid,
): UserNoteSubject | null => {
  const { member, groupUuid } = about
  if (member && !groupUuid) {
    return {
      kind: 'member',
      communityUuid: memberCommunityUuid,
      uuid: member.gradidoID,
    }
  }
  if (groupUuid && !member) {
    return { kind: 'group', communityUuid: Uuid.NIL, uuid: groupUuid }
  }
  return null
}

/** An emptied note is taken away rather than kept as an empty row: whitespace alone says nothing. */
export const isEmptyNote = (note: string): boolean => note.trim() === ''

/** A note as the wallet reads it from the list: what it is about in the wallet's names, and its words. */
export interface UserNoteEntry {
  communityUuid: Uuid | null
  gradidoID: Uuid | null
  groupUuid: Uuid | null
  note: string
}

/** A row of user_notes as an entry of the list: a person by the pair, a group by its uuid. */
export const userNoteEntryOf = (row: UserNoteSelect): UserNoteEntry =>
  row.subjectKind === 'group'
    ? { communityUuid: null, gradidoID: null, groupUuid: row.subjectUuid, note: row.note }
    : {
        communityUuid: row.subjectCommunityUuid,
        gradidoID: row.subjectUuid,
        groupUuid: null,
        note: row.note,
      }
