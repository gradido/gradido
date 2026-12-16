// AI-GENERATED — not an architecture reference

import {
  ChatMessageReactionSelect,
  ChatMessageSelect,
  dbFindUsersByIds,
  dbSelectChatGroupUuids,
  dbSelectChatMessageImageInfos,
  dbSelectChatMessageReactions,
  dbSelectChatMessagesByUuids,
  dbSelectUsersByUuids,
} from 'database'
import { Uuid } from 'shared'
import { chatMessagesOf } from './chatMessagesOf'

// What the database answers is mocked here: the subject is what a page of messages is put
// together from -- here, the quotations over its answers: which message an answer may quote, what
// is read for them, and in how many questions --, and the reactions under its messages.
jest.mock('database', () => {
  const originalModule = jest.requireActual('database')
  return {
    __esModule: true,
    ...originalModule,
    dbSelectChatMessagesByUuids: jest.fn(),
    dbSelectChatMessageImageInfos: jest.fn(),
    dbSelectChatMessageReactions: jest.fn(),
    dbSelectChatGroupUuids: jest.fn(),
    dbSelectUsersByUuids: jest.fn(),
    dbFindUsersByIds: jest.fn(),
    dbFindMemberAvatarTimestamps: jest.fn(async () => new Map()),
    getHomeCommunityDrizzle: jest.fn(async () => ({
      communityUuid: HOME,
      name: 'Gradido Akademie',
    })),
  }
})

const HOME = Uuid.parse('11111111-1111-4111-8111-111111111111')
const LENA = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const MAX = Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
const NORA = Uuid.parse('cccccccc-cccc-4ccc-8ccc-cccccccccccc')
const GROUP = Uuid.parse('30000000-0000-4000-8000-000000000009')
const DIRECT = 21
const IN_GROUP = 9
// With letters: the answer names its message in the other case than it is filed in.
const QUOTED = Uuid.parse('abcdef00-0000-4000-8000-00000000aa01')
const ANSWER = Uuid.parse('abcdef00-0000-4000-8000-00000000aa02')

const reader = { communityUuid: HOME, gradidoId: LENA }

const row = (rest: Partial<ChatMessageSelect> = {}): ChatMessageSelect => ({
  id: 5,
  messageUuid: QUOTED,
  conversationId: DIRECT,
  senderCommunityUuid: HOME,
  senderGradidoId: MAX,
  subject: null,
  body: 'Wann treffen wir uns?',
  forwardedFromCommunityUuid: null,
  forwardedFromGradidoId: null,
  replyToMessageUuid: null,
  notify: 'none',
  mailState: null,
  deliveryState: 'delivered',
  lastAttemptAt: null,
  delaySeconds: null,
  createdAt: new Date('2026-10-09T08:00:00.000Z'),
  editedAt: null,
  reactedAt: null,
  deletedAt: null,
  ...rest,
})
const quoted = (rest: Partial<ChatMessageSelect> = {}) => row(rest)
const answer = (rest: Partial<ChatMessageSelect> = {}) =>
  row({
    id: 6,
    messageUuid: ANSWER,
    senderGradidoId: LENA,
    body: 'Um elf.',
    replyToMessageUuid: Uuid.parse(QUOTED.toString().toUpperCase()),
    ...rest,
  })

const byUuids = dbSelectChatMessagesByUuids as jest.Mock
const imageInfos = dbSelectChatMessageImageInfos as jest.Mock
const reactionRows = dbSelectChatMessageReactions as jest.Mock
const groupUuids = dbSelectChatGroupUuids as jest.Mock
const usersByUuids = dbSelectUsersByUuids as jest.Mock
const usersByIds = dbFindUsersByIds as jest.Mock

const IDS: Record<string, number> = {
  [LENA.toString()]: 1,
  [MAX.toString()]: 2,
  [NORA.toString()]: 3,
}
const ALIASES: Record<string, string> = {
  [LENA.toString()]: 'lena',
  [MAX.toString()]: 'max',
  [NORA.toString()]: 'nora',
}

beforeEach(() => {
  jest.clearAllMocks()
  byUuids.mockResolvedValue([])
  imageInfos.mockResolvedValue([])
  reactionRows.mockResolvedValue([])
  groupUuids.mockResolvedValue(new Map())
  usersByUuids.mockImplementation(async (pairs: { gradidoId: Uuid }[]) =>
    pairs.map((pair) => ({ id: IDS[pair.gradidoId.toString()] })),
  )
  usersByIds.mockImplementation(async (ids: number[]) =>
    Object.entries(IDS)
      .filter(([, id]) => ids.includes(id))
      .map(([gradidoID, id]) => ({
        id,
        communityUuid: HOME,
        gradidoID: Uuid.parse(gradidoID),
        alias: ALIASES[gradidoID],
        foreign: false,
      })),
  )
})

describe('chatMessagesOf, the quotations over answers', () => {
  // A page without an answer costs no question more than before.
  it('asks for no quoted message where no row answers one', async () => {
    const [message] = await chatMessagesOf([quoted()], reader)

    expect(message.replyTo).toBeNull()
    expect(byUuids).not.toHaveBeenCalled()
  })

  it('quotes the message an answer names, whatever the case it names it in', async () => {
    byUuids.mockResolvedValue([quoted()])

    const [message] = await chatMessagesOf([answer()], reader)

    expect(byUuids).toHaveBeenCalledWith([Uuid.parse(QUOTED.toString().toUpperCase())])
    expect(message.replyTo).toMatchObject({
      id: 5,
      messageUuid: QUOTED.toString(),
      mine: false,
      excerpt: 'Wann treffen wir uns?',
      hasImage: false,
      // Between two members the thread knows both: nobody is looked up.
      senderUser: null,
    })
    expect(usersByUuids).not.toHaveBeenCalled()
  })

  it('says whether the reader wrote the quoted message', async () => {
    byUuids.mockResolvedValue([quoted({ senderGradidoId: LENA })])

    const [message] = await chatMessagesOf([answer()], reader)

    expect(message.replyTo?.mine).toBe(true)
  })

  /**
   * ⛔ The reader reads the conversation of the answer, and nothing says they read another. A
   * row that names a message of another conversation -- however it came to -- quotes nothing.
   */
  it('quotes nothing of a message that lies in another conversation', async () => {
    byUuids.mockResolvedValue([quoted({ conversationId: DIRECT + 1 })])

    const [message] = await chatMessagesOf([answer()], reader)

    expect(message.replyTo).toBeNull()
    expect(JSON.stringify(message)).not.toContain('Wann treffen wir uns?')
  })

  // Marked deleted, or not known here: the query hands back no row, and the answer stands alone.
  it('quotes nothing where the quoted message is not there', async () => {
    byUuids.mockResolvedValue([])

    const [message] = await chatMessagesOf([answer()], reader)

    expect(message.replyTo).toBeNull()
    expect(message.body).toBe('Um elf.')
  })

  // ⛔ One question for the whole page, never one per answer (AGENTS.md, Performance).
  it('reads the quoted messages of a whole page in one question, and their pictures with the page’s', async () => {
    const other = Uuid.parse('abcdef00-0000-4000-8000-00000000aa07')
    byUuids.mockResolvedValue([quoted(), quoted({ id: 4, messageUuid: other, body: '' })])
    imageInfos.mockResolvedValue([
      {
        imageUuid: 'i',
        messageUuid: Uuid.parse(other.toString().toUpperCase()),
        position: 0,
        width: 4,
        height: 3,
      },
    ])
    const rows = [
      answer({ id: 6 }),
      answer({
        id: 7,
        messageUuid: Uuid.parse('abcdef00-0000-4000-8000-00000000aa03'),
        replyToMessageUuid: other,
      }),
      answer({ id: 8, messageUuid: Uuid.parse('abcdef00-0000-4000-8000-00000000aa04') }),
    ]

    const messages = await chatMessagesOf(rows, reader)

    expect(byUuids).toHaveBeenCalledTimes(1)
    expect(imageInfos).toHaveBeenCalledTimes(1)
    expect(imageInfos.mock.calls[0][0]).toEqual(expect.arrayContaining([QUOTED, other, ANSWER]))
    // The picture of the quoted message is named, matched without regard to case -- not shown.
    expect(messages.map((message) => message.replyTo?.hasImage)).toEqual([false, true, false])
    expect(messages[1].replyTo?.excerpt).toBe('')
    // And it is the quoted message's picture, not the answer's.
    expect(messages[1].images).toEqual([])
  })

  it('names who wrote the quoted message in a group, as a group’s message names its writer', async () => {
    groupUuids.mockResolvedValue(new Map([[IN_GROUP, GROUP]]))
    byUuids.mockResolvedValue([quoted({ conversationId: IN_GROUP, senderGradidoId: NORA })])

    const [message] = await chatMessagesOf([answer({ conversationId: IN_GROUP })], reader)

    expect(message.groupUuid).toEqual(GROUP.toString())
    expect(message.senderUser?.alias).toBe('lena')
    expect(message.replyTo?.senderUser?.alias).toBe('nora')
    // The writers of the page and of what it quotes, in one go.
    expect(usersByUuids).toHaveBeenCalledTimes(1)
    expect(
      usersByUuids.mock.calls[0][0].map((pair: { gradidoId: Uuid }) => pair.gradidoId),
    ).toEqual(expect.arrayContaining([LENA, NORA]))
  })
})

/**
 * The reactions under the messages of a page (migration 0158): read in one question for the whole
 * page, and only where a message says it has had any.
 */
describe('chatMessagesOf, the reactions under messages', () => {
  const REACTED_AT = new Date('2026-10-11T06:30:00.000Z')
  const THUMB = '👍'
  const HEART = '❤️'
  const reaction = (
    id: number,
    messageId: number,
    gradidoId: Uuid,
    emoji: string,
    communityUuid = HOME,
  ): ChatMessageReactionSelect => ({
    id,
    messageId,
    communityUuid,
    gradidoId,
    emoji,
    createdAt: new Date('2026-10-11T06:00:00.000Z'),
  })

  // A page nobody reacted on costs no question more than before.
  it('asks for no reactions where no row has had any', async () => {
    const messages = await chatMessagesOf([quoted(), answer()], reader)

    expect(reactionRows).not.toHaveBeenCalled()
    expect(messages.map((message) => message.reactions)).toEqual([[], []])
    expect(messages.map((message) => message.reactedAt)).toEqual([null, null])
  })

  // ⛔ A row without the column at all -- built by hand, as the tests of the senders build
  // theirs -- has had no reaction either: `undefined` is not a moment.
  it('asks for no reactions of a row that comes without the column', async () => {
    const bare = quoted()
    delete (bare as Partial<ChatMessageSelect>).reactedAt

    const [message] = await chatMessagesOf([bare], reader)

    expect(reactionRows).not.toHaveBeenCalled()
    expect(message.reactions).toEqual([])
    expect(message.reactedAt).toBeNull()
  })

  it('asks once for the whole page, naming only the messages that have had any', async () => {
    reactionRows.mockResolvedValue([
      reaction(1, 5, MAX, THUMB),
      reaction(2, 7, LENA, HEART),
      reaction(3, 5, NORA, THUMB),
      reaction(4, 5, LENA, HEART),
    ])
    const rows = [
      quoted({ reactedAt: REACTED_AT }),
      answer(),
      row({
        id: 7,
        messageUuid: Uuid.parse('abcdef00-0000-4000-8000-00000000aa07'),
        reactedAt: REACTED_AT,
      }),
    ]

    const messages = await chatMessagesOf(rows, reader)

    expect(reactionRows.mock.calls).toEqual([[[5, 7]]])
    // Each message its own, each emoji once in the order it came up, and whose is the reader's.
    expect(messages.map((message) => message.reactions)).toEqual([
      [
        { emoji: THUMB, count: 2, mine: false },
        { emoji: HEART, count: 1, mine: true },
      ],
      [],
      [{ emoji: HEART, count: 1, mine: true }],
    ])
    expect(messages.map((message) => message.reactedAt)).toEqual([REACTED_AT, null, REACTED_AT])
  })

  // Every reaction was taken back: the moment stays, and the message has none.
  it('hands out none for a message whose reactions were all taken back', async () => {
    const [message] = await chatMessagesOf([quoted({ reactedAt: REACTED_AT })], reader)

    expect(reactionRows).toHaveBeenCalledTimes(1)
    expect(message.reactions).toEqual([])
    expect(message.reactedAt).toEqual(REACTED_AT)
  })

  it('takes the reader for the one who reacted whatever the case of the pair', async () => {
    reactionRows.mockResolvedValue([
      reaction(
        1,
        5,
        Uuid.parse(LENA.toString().toUpperCase()),
        THUMB,
        Uuid.parse(HOME.toString().toUpperCase()),
      ),
      reaction(2, 5, LENA, HEART, Uuid.parse('22222222-2222-4222-8222-222222222222')),
    ])

    const [message] = await chatMessagesOf([quoted({ reactedAt: REACTED_AT })], reader)

    // The same gradido id in another community is somebody else.
    expect(message.reactions).toEqual([
      { emoji: THUMB, count: 1, mine: true },
      { emoji: HEART, count: 1, mine: false },
    ])
  })

  // The quoted message's reactions are not the answer's, and are not asked for.
  it('asks for no reactions of a message that is only quoted', async () => {
    byUuids.mockResolvedValue([quoted({ reactedAt: REACTED_AT })])

    const [message] = await chatMessagesOf([answer()], reader)

    expect(message.replyTo).not.toBeNull()
    expect(reactionRows).not.toHaveBeenCalled()
    expect(message.reactions).toEqual([])
  })
})
