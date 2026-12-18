// AI-GENERATED — not an architecture reference
import { type MemberRef, memberKey } from '@/data/Member.logic'
import type { ThreadMessage } from './Contribution.schema'

/**
 * Who asked the open question, where it was a colleague: the newest message of the conversation
 * -- the notes left out, as on the server -- is a question of a moderator other than `moderator`.
 * A note written then takes the resubmission back. Null where no question is open, where the
 * moderator asked it, and where the thread is not all here: a page of it may miss the newest.
 */
export const colleagueQuestion = (
  status: string,
  messages: ThreadMessage[],
  count: number,
  moderator: MemberRef | null,
) => {
  if (status !== 'IN_PROGRESS' || !moderator?.gradidoID || count > messages.length) {
    return null
  }
  const newest = messages
    .filter((message) => message.type !== 'MODERATOR')
    .reduce<ThreadMessage | undefined>((latest, message) => {
      if (!latest) {
        return message
      }
      const later = new Date(message.createdAt).getTime() - new Date(latest.createdAt).getTime()
      return later > 0 || (later === 0 && message.id > latest.id) ? message : latest
    }, undefined)
  if (newest?.type !== 'DIALOG' || !newest.isModerator || !newest.userGradidoID) {
    return null
  }
  const asker = memberKey({
    gradidoID: newest.userGradidoID,
    communityUuid: newest.userCommunityUuid,
  })
  return asker === memberKey(moderator) ? null : { name: newest.userAlias ?? '' }
}

/** Who wrote in a thread, for their faces (askMemberAvatars); a writer who is gone is left out. */
export const threadAuthors = (messages: ThreadMessage[]) =>
  messages.flatMap(({ userGradidoID, userCommunityUuid, userAvatarUpdatedAt }) =>
    userGradidoID && userCommunityUuid
      ? [
          {
            gradidoID: userGradidoID,
            communityUuid: userCommunityUuid,
            avatarUpdatedAt: userAvatarUpdatedAt,
          },
        ]
      : [],
  )
