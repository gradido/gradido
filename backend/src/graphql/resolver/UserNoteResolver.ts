// AI-GENERATED — not an architecture reference
import { SetUserNoteArgs } from '@arg/SetUserNoteArgs'
import { memberRefOf } from '@input/MemberAvatarRefInput'
import { UserNoteSubjectInput } from '@input/UserNoteSubjectInput'
import { UserNote } from '@model/UserNote'
import { databaseErrorCode } from 'core'
import {
  dbDeleteUserNote,
  dbSelectUserNote,
  dbSelectUserNotesByUserId,
  dbUpsertUserNote,
  UserNoteSubject,
} from 'database'
import { Uuid } from 'shared'
import { Arg, Args, Authorized, Ctx, Mutation, Query, Resolver } from 'type-graphql'
import { RIGHTS } from '@/auth/RIGHTS'
import {
  isEmptyNote,
  USER_NOTES_MAX_PER_REQUEST,
  userNoteEntryOf,
  userNoteSubjectOf,
} from '@/data/UserNote.logic'
import { Context, getUser } from '@/server/context'
import { LogError } from '@/server/LogError'
import { resolveCommunityUuid } from './util/communities'

/**
 * A member's own notes on a person or a group (Bernd, 27.10.2026): the button beside the
 * magnifier of a chat window. Only the member reads them -- every query here is the signed-in
 * member's own, by `user.id`, and nothing of a note reaches the person or the group it is about,
 * another community, or the log (the request log writes no variables, and leaves out the answer
 * of a request that read one).
 *
 * The right of the contacts: a note is the member's own, as the hearts are.
 */
@Resolver()
export class UserNoteResolver {
  /** The member's note on this person or group; null where they keep none. */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Query(() => String, { nullable: true })
  async userNote(
    @Arg('about', () => UserNoteSubjectInput) about: UserNoteSubjectInput,
    @Ctx() context: Context,
  ): Promise<string | null> {
    const user = getUser(context)
    countNote(context)
    return dbSelectUserNote(user.id, await subjectOf(about))
  }

  /**
   * Every note the member keeps, for the search of the contacts page: it finds a person or a group
   * by the words of their note as well. Counted like one note.
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Query(() => [UserNote])
  async userNotes(@Ctx() context: Context): Promise<UserNote[]> {
    const user = getUser(context)
    countNote(context)
    const rows = await dbSelectUserNotesByUserId(user.id)
    return rows.map(userNoteEntryOf)
  }

  /**
   * Writes the note anew; an emptied note takes it away.
   *
   * ⛔ What the database throws does not leave this method: a failed query carries its parameters
   * in its message, and one of them is the note. Thrown on, it would be written to the request log
   * and sent back in the answer. The log gets the database's error code (as ChatEditResolver does).
   */
  @Authorized([RIGHTS.MANAGE_OWN_CONTACTS])
  @Mutation(() => Boolean)
  async setUserNote(
    @Args() { about, note }: SetUserNoteArgs,
    @Ctx() context: Context,
  ): Promise<boolean> {
    const user = getUser(context)
    countNote(context)
    const subject = await subjectOf(about)
    try {
      if (isEmptyNote(note)) {
        await dbDeleteUserNote(user.id, subject)
      } else {
        await dbUpsertUserNote(user.id, subject, note)
      }
    } catch (error) {
      throw new LogError('USER_NOTE_NOT_STORED', databaseErrorCode(error))
    }
    return true
  }
}

/**
 * ⛔ Counted in the HTTP request's budget: a document may repeat a field under any number of
 * aliases (RequestBudget). The count also keeps the answer of a request that read a note out of
 * the log (plugins.ts).
 */
const countNote = (context: Context): void => {
  context.requestBudget.userNotesServed += 1
  const served = context.requestBudget.userNotesServed
  if (served > USER_NOTES_MAX_PER_REQUEST) {
    throw new LogError('Too many notes asked for at once', served)
  }
}

const subjectOf = async (about: UserNoteSubjectInput): Promise<UserNoteSubject> => {
  const member = about.member ? memberRefOf(about.member) : null
  const memberCommunityUuid = member ? await resolveCommunityUuid(member.communityUuid) : Uuid.NIL
  const subject = userNoteSubjectOf(
    { member, groupUuid: about.groupUuid ? Uuid.parse(about.groupUuid) : null },
    memberCommunityUuid,
  )
  if (!subject) {
    throw new LogError('A note is about one member or one group')
  }
  return subject
}
