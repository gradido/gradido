// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import type { ThreadMessage } from './Contribution.schema'
import { colleagueQuestion, threadAuthors } from './ContributionThread.logic'

describe('colleagueQuestion', () => {
  const me = { gradidoID: 'me', communityUuid: 'c' }
  const message = (id: number, more: Partial<ThreadMessage> = {}): ThreadMessage => ({
    id,
    message: '',
    createdAt: '2026-10-06T09:00:00.000Z',
    type: 'DIALOG',
    userAlias: 'colleague',
    userId: 2,
    userAvatarColorIndex: null,
    userGradidoID: 'other',
    userCommunityUuid: 'c',
    userAvatarUpdatedAt: null,
    isModerator: true,
    image: null,
    ...more,
  })

  it('names the colleague whose question is the newest word, notes left out', () => {
    const thread = [
      message(1, { isModerator: false, userGradidoID: 'member' }),
      message(2),
      message(3, { type: 'MODERATOR', userGradidoID: 'me' }),
    ]
    expect(colleagueQuestion('IN_PROGRESS', thread, 3, me)).toEqual({ name: 'colleague' })
  })

  it('takes the later of two at the same moment by its id', () => {
    const thread = [message(2), message(1, { isModerator: false, userGradidoID: 'member' })]
    expect(colleagueQuestion('IN_PROGRESS', thread, 2, me)).toEqual({ name: 'colleague' })
  })

  it('knows of none where the moderator asked, the member answered, or the thread is not all here', () => {
    expect(
      colleagueQuestion('IN_PROGRESS', [message(1, { userGradidoID: 'me' })], 1, me),
    ).toBeNull()
    expect(
      colleagueQuestion(
        'IN_PROGRESS',
        [message(1), message(2, { isModerator: false, userGradidoID: 'member' })],
        2,
        me,
      ),
    ).toBeNull()
    expect(colleagueQuestion('IN_PROGRESS', [message(1)], 2, me)).toBeNull()
    expect(colleagueQuestion('PENDING', [message(1)], 1, me)).toBeNull()
  })
})

describe('threadAuthors', () => {
  const message = (more: Partial<ThreadMessage>): ThreadMessage => ({
    id: 1,
    message: '',
    createdAt: '2026-11-14T09:00:00.000Z',
    type: 'DIALOG',
    userAlias: 'someone',
    userId: 2,
    userAvatarColorIndex: null,
    userGradidoID: 'g',
    userCommunityUuid: 'c',
    userAvatarUpdatedAt: '2026-11-01T00:00:00.000Z',
    isModerator: false,
    image: null,
    ...more,
  })

  it('names who wrote, by the pair and the date of the picture, and leaves out who is gone', () => {
    expect(
      threadAuthors([
        message({}),
        message({ userGradidoID: null, userCommunityUuid: null }),
        message({ userGradidoID: 'h', userAvatarUpdatedAt: null }),
      ]),
    ).toEqual([
      { gradidoID: 'g', communityUuid: 'c', avatarUpdatedAt: '2026-11-01T00:00:00.000Z' },
      { gradidoID: 'h', communityUuid: 'c', avatarUpdatedAt: null },
    ])
  })
})
