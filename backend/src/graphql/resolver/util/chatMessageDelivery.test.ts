// AI-GENERATED — not an architecture reference
import {
  ChatMessageWireInput,
  readChatMemberMutedAt,
  recordChatMessageMailState,
  removeChatMessageImages,
  sendCustomEmail,
  storeChatMessage,
  storeChatMessageImages,
  storeForeignUser,
} from 'core'
import { ChatMessageSelect, CommunitiesSelect, User as DbUser } from 'database'
import { CHAT_IMAGE_MAX_BYTES, FEDERATION_REQUEST_MAX_BYTES, MESSAGE_MAX_CHARS, Uuid } from 'shared'
import { deliverChatMessageAcrossBorder, deliverChatMessageLocally } from './chatMessageDelivery'

// What the database would do is mocked here: the helper's own decisions are the subject --
// above all the one no database test can bring about, a row that could not be filed.
// ChatResolver.test.ts and TransactionResolver.test.ts run the same ways against a database.
// The other community is a client whose answer each test says.
const mockChatMessage = jest.fn()
const mockGetClient = jest.fn()
jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    storeChatMessage: jest.fn(),
    readChatMemberMutedAt: jest.fn(),
    recordChatMessageMailState: jest.fn(),
    sendCustomEmail: jest.fn(),
    storeChatMessageImages: jest.fn(),
    removeChatMessageImages: jest.fn(),
    storeForeignUser: jest.fn(),
    ApiClientCache: { getInstance: () => ({ get: mockGetClient }) },
  }
})

const HOME = Uuid.parse('11111111-1111-4111-8111-111111111111')
const PEER = Uuid.parse('22222222-2222-4222-8222-222222222222')
const ANNA = Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
const BEN = Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')

const anna = {
  communityUuid: HOME,
  gradidoID: ANNA,
  alias: 'anna',
  firstName: 'Anna',
  lastName: 'Near',
} as unknown as DbUser
const ben = {
  communityUuid: HOME,
  gradidoID: BEN,
  alias: 'ben',
  firstName: 'Ben',
  lastName: 'Near',
  language: 'de',
  emailContact: { email: 'ben@example.org' },
} as unknown as DbUser

const row = (deliveryState: 'delivered' | 'pending'): ChatMessageSelect => ({
  id: 5,
  messageUuid: Uuid.parse('10000000-0000-4000-8000-000000000005'),
  conversationId: 3,
  senderCommunityUuid: HOME,
  senderGradidoId: ANNA,
  subject: null,
  body: 'Shall we meet at ten?',
  notify: 'email',
  mailState: null,
  deliveryState,
  lastAttemptAt: null,
  delaySeconds: null,
  forwardedFromCommunityUuid: null,
  forwardedFromGradidoId: null,
  replyToMessageUuid: null,
  createdAt: new Date('2026-09-24T12:00:00.000Z'),
  editedAt: null,
  reactedAt: null,
  deletedAt: null,
})

const store = storeChatMessage as jest.Mock
const mutedAt = readChatMemberMutedAt as jest.Mock
const recordMail = recordChatMessageMailState as jest.Mock
const mail = sendCustomEmail as jest.Mock
const storePictures = storeChatMessageImages as jest.Mock
const removePictures = removeChatMessageImages as jest.Mock
const fileForeignUser = storeForeignUser as jest.Mock

/** What the transport reports for a mail that went out -- the mail functions pass it on. */
const SENT = { accepted: ['ben@example.org'], response: '250 2.0.0 Ok: queued' }

beforeEach(() => {
  jest.clearAllMocks()
  mutedAt.mockResolvedValue(null)
  recordMail.mockResolvedValue(true)
  mail.mockResolvedValue(SENT)
  storePictures.mockResolvedValue(true)
  removePictures.mockResolvedValue(undefined)
  fileForeignUser.mockResolvedValue({ success: true, value: 12 })
})

describe('deliverChatMessageLocally', () => {
  /** As the chat calls it: (true, …, false). As the form does: (false, 'email', true). */
  const local = (requireStored: boolean, notify: 'email' | 'none' = 'email', letter = false) =>
    deliverChatMessageLocally({
      senderUser: anna,
      recipientUser: ben,
      subject: null,
      body: 'Shall we meet at ten?',
      notify,
      requireStored,
      letter,
    })

  it('files the message and mails what was asked for to a recipient who did not mute', async () => {
    store.mockResolvedValue(row('delivered'))

    expect(await local(true)).toEqual({ ...row('delivered'), mailState: 'mailed' })

    expect(mutedAt).toHaveBeenCalledWith(3, { communityUuid: HOME, gradidoId: BEN })
    expect(mail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ben@example.org',
        subject: '',
        memo: 'Shall we meet at ten?',
      }),
    )
  })

  // What the message answers is filed with it -- and nothing where it answers none.
  it('files the message with the message it answers, and with none otherwise', async () => {
    store.mockResolvedValue(row('delivered'))
    const ANSWERED = Uuid.parse('abcdef00-0000-4000-8000-00000000aa01')

    await deliverChatMessageLocally({
      senderUser: anna,
      recipientUser: ben,
      subject: null,
      body: 'At ten, then.',
      notify: 'none',
      requireStored: true,
      letter: false,
      replyToMessageUuid: ANSWERED,
    })
    expect(store.mock.calls[0][0].replyToMessageUuid).toEqual(ANSWERED)

    await local(true, 'none')
    expect(store.mock.calls[1][0].replyToMessageUuid).toBeNull()
  })

  it('mails nothing that was not asked for, and nothing to a muted recipient', async () => {
    store.mockResolvedValue(row('delivered'))
    await local(true, 'none')
    mutedAt.mockResolvedValue(new Date())
    await local(true, 'email')

    expect(mail).not.toHaveBeenCalled()
  })

  // ⛔ The chat: the row is the message. Not filed, not sent -- and no mail.
  it('mails nothing where the row that is the message could not be filed', async () => {
    store.mockResolvedValue(null)

    expect(await local(true)).toBeNull()

    expect(mutedAt).not.toHaveBeenCalled()
    expect(mail).not.toHaveBeenCalled()
  })

  // The form: the mail is the message, as it was before the chat.
  it('mails the form message whether its row could be filed or not', async () => {
    store.mockResolvedValue(null)

    expect(await local(false, 'email', true)).toBeNull()

    expect(mail).toHaveBeenCalledTimes(1)
  })

  // E-034, A3: the form writes letters, and a letter is mailed whatever the quiet. The chat
  // message with a tick to the same muted recipient mails nothing (above).
  it('mails a letter to a recipient who muted the conversation', async () => {
    store.mockResolvedValue(row('delivered'))
    mutedAt.mockResolvedValue(new Date())

    await local(false, 'email', true)

    expect(mail).toHaveBeenCalledWith(expect.objectContaining({ email: 'ben@example.org' }))
  })

  it('mails a letter to a recipient who did not mute', async () => {
    store.mockResolvedValue(row('delivered'))

    await local(false, 'email', true)

    expect(mail).toHaveBeenCalledTimes(1)
  })
})

/**
 * E-034, A2: the row says what became of the mail -- decided here, for a recipient of this
 * community -- and the copy handed back says the same.
 */
describe('deliverChatMessageLocally, what became of the mail', () => {
  const local = (notify: 'email' | 'none', letter = false, recipientUser: DbUser = ben) =>
    deliverChatMessageLocally({
      senderUser: anna,
      recipientUser,
      subject: null,
      body: 'Shall we meet at ten?',
      notify,
      requireStored: !letter,
      letter,
    })

  beforeEach(() => {
    store.mockResolvedValue(row('delivered'))
  })

  it('MAILED where it was asked for and the recipient did not mute', async () => {
    expect((await local('email'))?.mailState).toBe('mailed')
    expect(recordMail.mock.calls).toEqual([[5, 'mailed']])
    expect(mail).toHaveBeenCalledTimes(1)
  })

  it('MUTED where it was asked for and the recipient muted the conversation', async () => {
    mutedAt.mockResolvedValue(new Date())

    expect((await local('email'))?.mailState).toBe('muted')
    expect(recordMail.mock.calls).toEqual([[5, 'muted']])
    expect(mail).not.toHaveBeenCalled()
  })

  it('nothing where no mail was asked for', async () => {
    expect((await local('none'))?.mailState).toBeNull()
    expect(recordMail).not.toHaveBeenCalled()
  })

  it('MAILED for a letter, muted or not', async () => {
    mutedAt.mockResolvedValue(new Date())

    expect((await local('email', true))?.mailState).toBe('mailed')
    expect(recordMail.mock.calls).toEqual([[5, 'mailed']])
  })

  // No address, no mail: MAILED would say something that did not happen.
  it('nothing where the recipient has no address to mail to', async () => {
    const withoutAddress = { ...ben, emailContact: null } as unknown as DbUser

    expect((await local('email', false, withoutAddress))?.mailState).toBeNull()
    expect(mail).not.toHaveBeenCalled()
    expect(recordMail).not.toHaveBeenCalled()
  })

  // coderabbit on #3982: MAILED only for a mail that went out -- mail switched off (null), the
  // transport failed (nothing, logged there), or an Error.
  it('nothing where the mail did not go out', async () => {
    for (const failed of [null, undefined, new Error('Connection timeout')]) {
      mail.mockResolvedValue(failed)

      expect((await local('email'))?.mailState).toBeNull()
    }
    expect(mail).toHaveBeenCalledTimes(3)
    expect(recordMail).not.toHaveBeenCalled()
  })

  // What the row says: where the state could not be recorded, the copy says nothing of it.
  it('hands back the row as filed where the state could not be recorded', async () => {
    recordMail.mockResolvedValue(false)

    expect(await local('email')).toEqual(row('delivered'))
    expect(mail).toHaveBeenCalledTimes(1)
  })
})

/**
 * P7: a message with a picture. The picture is filed first, under the uuid the message is filed
 * with after it; a message that could not be filed takes its picture back out. Neither order
 * nor the taking back can be brought about on purpose against a database -- the database tests
 * (ChatResolver.test.ts) run the way through once.
 */
describe('deliverChatMessageLocally with a picture', () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9])
  const picture = { image: JPEG, width: 800, height: 600 }

  const withPicture = () =>
    deliverChatMessageLocally({
      senderUser: anna,
      recipientUser: ben,
      subject: null,
      body: '',
      notify: 'email',
      requireStored: true,
      letter: false,
      images: [picture],
    })

  it('files the picture first, under the uuid the message is filed with', async () => {
    const steps: string[] = []
    storePictures.mockImplementation(async () => {
      steps.push('picture')
      return true
    })
    store.mockImplementation(async () => {
      steps.push('message')
      return row('delivered')
    })

    await withPicture()

    expect(steps).toEqual(['picture', 'message'])
    const [pictureUuid, pictures] = storePictures.mock.calls[0]
    expect(store.mock.calls[0][0].messageUuid).toEqual(pictureUuid)
    expect(pictures).toEqual([{ ...picture, imageUuid: expect.any(Uuid), position: 0 }])
    expect(removePictures).not.toHaveBeenCalled()
  })

  // A new uuid for every message: two messages never share their pictures.
  it('names every message anew', async () => {
    store.mockResolvedValue(row('delivered'))

    await withPicture()
    await withPicture()

    const [first, second] = storePictures.mock.calls.map(([messageUuid]) => messageUuid)
    expect(first).not.toBe(second)
    expect(storePictures.mock.calls[0][1][0].imageUuid).not.toEqual(
      storePictures.mock.calls[1][1][0].imageUuid,
    )
  })

  // MAIL-008: the mail says there is a picture, and carries none.
  it('mails that the message carries a picture, and not the picture', async () => {
    store.mockResolvedValue(row('delivered'))

    await withPicture()

    expect(mail).toHaveBeenCalledWith(expect.objectContaining({ memo: '', hasImage: true }))
    expect(JSON.stringify(mail.mock.calls)).not.toContain(JPEG.toString('base64'))
  })

  it('mails no word of a picture about a message without one', async () => {
    store.mockResolvedValue(row('delivered'))

    await deliverChatMessageLocally({
      senderUser: anna,
      recipientUser: ben,
      subject: null,
      body: 'Shall we meet at ten?',
      notify: 'email',
      requireStored: true,
      letter: false,
    })

    expect(mail).toHaveBeenCalledWith(expect.objectContaining({ hasImage: false }))
  })

  // ⛔ Where the picture could not be filed, nothing is: no message, no mail.
  it('files no message and mails nothing where the picture could not be filed', async () => {
    storePictures.mockResolvedValue(false)
    store.mockResolvedValue(row('delivered'))

    expect(await withPicture()).toBeNull()

    expect(store).not.toHaveBeenCalled()
    expect(mail).not.toHaveBeenCalled()
  })

  // ⛔ A message without its picture would be an empty bubble, a picture without its message is
  // nobody's: the picture goes back out, under the uuid it was filed with.
  it('takes the picture back out where the message could not be filed, and mails nothing', async () => {
    store.mockResolvedValue(null)

    expect(await withPicture()).toBeNull()

    expect(removePictures.mock.calls).toEqual([[storePictures.mock.calls[0][0]]])
    expect(mail).not.toHaveBeenCalled()
  })

  it('files no picture, and takes none back, for a message without one', async () => {
    store.mockResolvedValue(null)

    await deliverChatMessageLocally({
      senderUser: anna,
      recipientUser: ben,
      subject: 'About Sunday',
      body: 'Coffee?',
      notify: 'email',
      requireStored: false,
      letter: true,
    })

    expect(storePictures).not.toHaveBeenCalled()
    expect(removePictures).not.toHaveBeenCalled()
    // The form's mail goes out whatever became of the row, as before.
    expect(mail).toHaveBeenCalledTimes(1)
  })
})

describe('deliverChatMessageAcrossBorder', () => {
  const receiverCom = { communityUuid: PEER } as CommunitiesSelect
  /** The recipient, as their server answers with them. */
  const aboutBen = {
    recipient: {
      alias: 'ben',
      gradidoId: BEN.toString(),
      communityUuid: PEER.toString(),
      avatarUpdatedAt: null,
    },
  }
  const answers = (data: unknown) => mockChatMessage.mockResolvedValue({ data, error: null })
  const refuses = (status: number, value: string) =>
    mockChatMessage.mockResolvedValue({ data: null, error: { status, value } })

  const across = (
    notify: 'email' | 'none' = 'email',
    letter = false,
    replyToMessageUuid: Uuid | null = null,
  ) =>
    deliverChatMessageAcrossBorder({
      letter,
      senderUser: anna,
      receiverCom,
      recipientGradidoId: BEN,
      subject: null,
      body: 'Shall we meet at ten?',
      notify,
      replyToMessageUuid,
    })

  /** What the last request carried. */
  const sent = (): ChatMessageWireInput =>
    mockChatMessage.mock.calls[mockChatMessage.mock.calls.length - 1][0]

  beforeEach(() => {
    mockGetClient.mockReturnValue({ chatMessage: mockChatMessage })
  })

  it('sends, files the recipient, then the own copy as delivered, and hands it back', async () => {
    const steps: string[] = []
    mockChatMessage.mockImplementation(async () => {
      steps.push('request')
      return { data: { ...aboutBen, mailState: null }, error: null }
    })
    fileForeignUser.mockImplementation(async () => {
      steps.push('recipient')
      return { success: true, value: 12 }
    })
    store.mockImplementation(async () => {
      steps.push('copy')
      return row('delivered')
    })

    const { stored, error } = await across()

    expect(steps).toEqual(['request', 'recipient', 'copy'])
    expect(mockGetClient).toHaveBeenCalledWith(receiverCom)
    expect(fileForeignUser).toHaveBeenCalledWith({
      alias: 'ben',
      gradidoId: BEN,
      communityUuid: PEER,
      avatarUpdatedAt: null,
    })
    expect(store.mock.calls[0][0]).toMatchObject({ deliveryState: 'delivered', notify: 'email' })
    expect(stored).toEqual(row('delivered'))
    expect(error).toBeNull()
    expect(sent()).toEqual({
      sender: { communityUuid: HOME, gradidoId: ANNA, alias: 'anna' },
      recipient: { communityUuid: PEER, gradidoId: BEN },
      messageUuid: store.mock.calls[0][0].messageUuid,
      subject: null,
      body: 'Shall we meet at ten?',
      notify: 'email',
      images: [],
    })
  })

  // Not reached, or not taken: not sent -- nothing of it stays here, nobody is filed.
  it('files nothing and hands back the error where the other side did not take the message', async () => {
    refuses(404, 'NOT_FOUND')

    expect(await across()).toEqual({ stored: null, error: '404: NOT_FOUND' })
    expect(store).not.toHaveBeenCalled()
    expect(fileForeignUser).not.toHaveBeenCalled()
  })

  // ⚠️ No conversation here names somebody without a users row: no recipient, no copy.
  it('files nothing where the answer names another member, or nobody', async () => {
    store.mockResolvedValue(row('delivered'))
    for (const answer of [
      {
        ...aboutBen,
        recipient: { ...aboutBen.recipient, gradidoId: ANNA.toString() },
        mailState: null,
      },
      { mailState: null },
    ]) {
      answers(answer)
      expect(await across()).toEqual({ stored: null, error: null })
    }
    expect(fileForeignUser).not.toHaveBeenCalled()
    expect(store).not.toHaveBeenCalled()
  })

  it('files no copy where the recipient could not be filed', async () => {
    store.mockResolvedValue(row('delivered'))
    answers({ ...aboutBen, mailState: null })
    for (const failure of [
      () => fileForeignUser.mockRejectedValue(new Error('database gone')),
      () => fileForeignUser.mockResolvedValue({ success: false, error: new Error('alias taken') }),
    ]) {
      failure()
      expect(await across()).toEqual({ stored: null, error: null })
    }
    expect(store).not.toHaveBeenCalled()
  })

  // ⚠️ The other server has it, this one could not file it: no copy, and no error to hand back.
  it('hands back no copy where the own copy could not be filed after the delivery', async () => {
    store.mockResolvedValue(null)
    answers({ ...aboutBen, mailState: 'mailed' })

    expect(await across()).toEqual({ stored: null, error: null })
    expect(mockChatMessage).toHaveBeenCalledTimes(1)
  })

  it('sends nothing to a recipient that is named by no gradido id', async () => {
    const result = await deliverChatMessageAcrossBorder({
      letter: true,
      senderUser: anna,
      receiverCom,
      recipientGradidoId: Uuid.NIL,
      subject: null,
      body: 'Hello',
      notify: 'email',
    })
    expect(result).toEqual({ stored: null, error: 'Recipient user not found' })
    expect(store).not.toHaveBeenCalled()
    expect(mockChatMessage).not.toHaveBeenCalled()
  })

  it('throws for a message the request would refuse, and files and sends nothing', async () => {
    await expect(
      deliverChatMessageAcrossBorder({
        letter: true,
        senderUser: { ...anna, alias: 'ù' } as DbUser,
        receiverCom,
        recipientGradidoId: BEN,
        subject: null,
        body: 'Hello',
        notify: 'email',
      }),
    ).rejects.toThrow()
    expect(store).not.toHaveBeenCalled()
    expect(mockChatMessage).not.toHaveBeenCalled()
  })

  /**
   * An answer to a member of another community: this server's own copy is filed with the message
   * it answers. ⚠️ The request does not carry it yet -- the other server files an ordinary
   * message. The step across the border adds the field; this test then changes with it.
   */
  it('files the own copy with the message it answers, and sends the request without it', async () => {
    store.mockResolvedValue(row('delivered'))
    answers({ ...aboutBen, mailState: null })
    const ANSWERED = Uuid.parse('abcdef00-0000-4000-8000-00000000aa01')

    await across('none', false, ANSWERED)

    expect(store.mock.calls[0][0].replyToMessageUuid).toEqual(ANSWERED)
    expect(JSON.stringify(sent())).not.toContain(ANSWERED.toString())
  })

  // E-034, A3: the receiving server mails a letter whatever the quiet -- it has to know it is one.
  it("sends notify 'letter' for the form, and files the copy as a wish for a mail", async () => {
    store.mockResolvedValue(row('delivered'))
    answers({ ...aboutBen, mailState: 'mailed' })

    await across('email', true)

    expect(sent().notify).toBe('letter')
    expect(store.mock.calls[0][0]).toMatchObject({ notify: 'email' })
  })

  /** E-034, A2: the recipient's server answers what became of the mail. */
  it('notes the answer of the other server on the own copy', async () => {
    store.mockResolvedValue(row('delivered'))

    for (const [answer, noted] of [
      [{ ...aboutBen, mailState: 'mailed' }, 'mailed'],
      [{ ...aboutBen, mailState: 'muted' }, 'muted'],
      [{ ...aboutBen, mailState: null }, null],
    ] as [unknown, string | null][]) {
      recordMail.mockClear()
      answers(answer)

      const { stored, error } = await across()

      expect(recordMail.mock.calls).toEqual(noted === null ? [] : [[5, noted]])
      expect(stored).toEqual({ ...row('delivered'), mailState: noted })
      expect(error).toBeNull()
    }
  })

  it('hands back the copy as filed where the mail state could not be recorded', async () => {
    store.mockResolvedValue(row('delivered'))
    answers({ ...aboutBen, mailState: 'mailed' })
    recordMail.mockResolvedValue(false)

    expect((await across()).stored).toEqual(row('delivered'))
  })

  /**
   * P7b: the picture travels with the message. The request is measured first; then the picture
   * is filed, under the names the request gives it, then the request goes out, then the own copy.
   */
  describe('with a picture', () => {
    const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9])
    /** The wallet's target (E-046), a picture of bytes that are not the same all over. */
    const WALLET_PICTURE = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      Buffer.from(Array.from({ length: 32 * 1024 - 4 }, (_, n) => (n * 7919) % 251)),
      Buffer.from([0xff, 0xd9]),
    ])

    const withPicture = (image: Buffer, body = 'Look at this') =>
      deliverChatMessageAcrossBorder({
        senderUser: anna,
        receiverCom,
        recipientGradidoId: BEN,
        subject: null,
        body,
        notify: 'email',
        letter: false,
        images: [{ image, width: 924, height: 520 }],
      })

    it('files the picture, sends, then files the own copy -- the picture under the names the request gives it', async () => {
      const steps: string[] = []
      storePictures.mockImplementation(async () => {
        steps.push('picture')
        return true
      })
      store.mockImplementation(async () => {
        steps.push('copy')
        return row('delivered')
      })
      mockChatMessage.mockImplementation(async () => {
        steps.push('request')
        return { data: { ...aboutBen, mailState: 'mailed' }, error: null }
      })

      const { stored, error } = await withPicture(JPEG)

      expect(steps).toEqual(['picture', 'request', 'copy'])
      expect(error).toBeNull()
      expect(stored?.deliveryState).toBe('delivered')
      const [messageUuid, pictures] = storePictures.mock.calls[0]
      expect(store.mock.calls[0][0].messageUuid).toEqual(messageUuid)
      expect(pictures).toEqual([
        {
          image: JPEG,
          width: 924,
          height: 520,
          imageUuid: expect.any(Uuid),
          position: 0,
        },
      ])
      expect(sent().messageUuid).toBe(messageUuid)
      expect(sent().images).toEqual([
        {
          imageUuid: pictures[0].imageUuid,
          width: 924,
          height: 520,
          data: JPEG.toString('base64'),
        },
      ])
      expect(removePictures).not.toHaveBeenCalled()
    })

    // Cyrillic letters are two bytes each: the heaviest of the languages the wallet speaks.
    it("sends the wallet's picture with a text of full length in Cyrillic letters", async () => {
      store.mockResolvedValue(row('delivered'))
      answers({ ...aboutBen, mailState: null })
      const russian = 'Привет из Москвы, до встречи завтра утром! '
        .repeat(MESSAGE_MAX_CHARS)
        .slice(0, MESSAGE_MAX_CHARS)

      await withPicture(WALLET_PICTURE, russian)

      expect(mockChatMessage).toHaveBeenCalledTimes(1)
      expect(sent().images?.[0].data).toBe(WALLET_PICTURE.toString('base64'))
    })

    // The heaviest text beside the largest picture fits (shared CHAT_IMAGE_MAX_BYTES): before the
    // peer api the sealed command did not.
    it('sends a text of full length in Chinese beside the largest picture', async () => {
      store.mockResolvedValue(row('delivered'))
      answers({ ...aboutBen, mailState: null })

      await withPicture(Buffer.alloc(CHAT_IMAGE_MAX_BYTES, 1), '你'.repeat(MESSAGE_MAX_CHARS))

      expect(mockChatMessage).toHaveBeenCalledTimes(1)
    })

    // ⛔ A backstop: no picture this server accepts is this large. Refused before anything is
    // filed or sent, rather than answered by the other server with a bare 413.
    it('refuses a request too large for the other server, and files and sends nothing', async () => {
      await expect(withPicture(Buffer.alloc(FEDERATION_REQUEST_MAX_BYTES, 1))).rejects.toThrow(
        'CHAT_MESSAGE_NOT_SENT: TOO_LARGE_ACROSS_BORDER',
      )

      expect(storePictures).not.toHaveBeenCalled()
      expect(store).not.toHaveBeenCalled()
      expect(mockChatMessage).not.toHaveBeenCalled()
    })

    it('takes the picture back out and files nothing where the other side refuses it', async () => {
      refuses(400, 'CHAT_IMAGE_NOT_ACCEPTED: NOT_JPEG')

      const { stored, error } = await withPicture(JPEG)

      expect(stored).toBeNull()
      expect(error).toContain('NOT_JPEG')
      expect(store).not.toHaveBeenCalled()
      expect(removePictures.mock.calls).toEqual([[storePictures.mock.calls[0][0]]])
    })

    it('files no copy and sends nothing where the picture could not be filed', async () => {
      storePictures.mockResolvedValue(false)

      expect(await withPicture(JPEG)).toEqual({ stored: null, error: null })

      expect(store).not.toHaveBeenCalled()
      expect(mockChatMessage).not.toHaveBeenCalled()
    })

    it('takes the picture back out where the own copy could not be filed', async () => {
      store.mockResolvedValue(null)
      answers({ ...aboutBen, mailState: null })

      expect(await withPicture(JPEG)).toEqual({ stored: null, error: null })

      expect(removePictures.mock.calls).toEqual([[storePictures.mock.calls[0][0]]])
    })
  })
})
