// AI-GENERATED — not an architecture reference

import {
  ApolloServerTestClient,
  cleanDB,
  resetToken,
  TEST_PICTURE_BASE64,
  TEST_PICTURE_SIZE,
  testEnvironment,
} from '@test/helpers'
import {
  CONFIG as CORE_CONFIG,
  sendChatGroupAddedEmail,
  sendChatGroupMessageEmail,
  sendCustomEmail,
} from 'core'
import {
  AppDatabase,
  chatConversationsTable,
  chatMessagesTable,
  User as DbUser,
  UserContact as DbUserContact,
  dbUpdateChatConversationMemberRole,
  User,
} from 'database'
import { GraphQLError } from 'graphql'
import { gql } from 'graphql-tag'
import { Uuid } from 'shared'
import { CONFIG } from '@/config'
import { userFactory } from '@/seeds/factory/user'
import {
  addChatGroupMembers,
  createChatGroup,
  leaveChatGroup,
  login,
  markChatGroupRead,
  removeChatGroupMember,
  renameChatGroup,
  sendChatGroupMessage,
  sendChatMessage,
  setChatGroupCountsInMenu,
  setChatGroupModerator,
  setChatGroupMuted,
} from '@/seeds/graphql/mutations'
import {
  chatGroupMembers,
  chatGroupMessages,
  chatGroups,
  chatMessageImage,
  contactList,
} from '@/seeds/graphql/queries'
import { bibiBloxberg } from '@/seeds/users/bibi-bloxberg'
import { bobBaumeister } from '@/seeds/users/bob-baumeister'
import { garrickOllivander } from '@/seeds/users/garrick-ollivander'
import { peterLustig } from '@/seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '@/seeds/users/raeuber-hotzenplotz'

// The mails are watched, to see who is mailed about what, and answer as mails that went out.
// Nothing is sent either way.
jest.mock('core', () => {
  const originalModule = jest.requireActual('core')
  return {
    __esModule: true,
    ...originalModule,
    sendCustomEmail: jest.fn(async () => ({ accepted: ['watched'] })),
    sendChatGroupAddedEmail: jest.fn(async () => ({ accepted: ['watched'] })),
    sendChatGroupMessageEmail: jest.fn(async () => ({ accepted: ['watched'] })),
  }
})

CORE_CONFIG.EMAIL = false

let mutate: ApolloServerTestClient['mutate']
let query: ApolloServerTestClient['query']
let testEnv: {
  mutate: ApolloServerTestClient['mutate']
  query: ApolloServerTestClient['query']
  db: AppDatabase
}

let bibi: User
let bob: User
let peter: User
let raeuber: User
let ottilie: User

type ChatRef = { communityUuid: Uuid | null; gradidoID: Uuid }
const ref = (member: User): ChatRef => ({
  communityUuid: member.communityUuid,
  gradidoID: member.gradidoID,
})

const loginAs = async (email: string): Promise<void> => {
  await mutate({ mutation: login, variables: { email, password: 'Aa12345_' } })
}

/** Waits for what a request does not wait for: the mails it started. */
const mailsSent = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

const addedMails = () => (sendChatGroupAddedEmail as jest.Mock).mock.calls.map(([data]) => data)
const announcements = () =>
  (sendChatGroupMessageEmail as jest.Mock).mock.calls.map(([data]) => data)
const clearMails = () => {
  ;(sendChatGroupAddedEmail as jest.Mock).mockClear()
  ;(sendChatGroupMessageEmail as jest.Mock).mockClear()
  ;(sendCustomEmail as jest.Mock).mockClear()
}

const open = (title: string, members: ChatRef[]): Promise<any> =>
  mutate({ mutation: createChatGroup, variables: { title, members } })

const opened = async (title: string, members: ChatRef[]) => {
  const res = await open(title, members)
  expect(res.errors).toBeUndefined()
  return res.data.createChatGroup
}

type ChatPicture = { data: string; width: number; height: number }

const write = (
  groupUuid: Uuid,
  body: string,
  announce: boolean,
  image?: ChatPicture,
): Promise<any> =>
  mutate({
    mutation: sendChatGroupMessage,
    variables: { groupUuid, body, announce, ...(image ? { image } : {}) },
  })

const wrote = async (groupUuid: Uuid, body: string, announce: boolean, image?: ChatPicture) => {
  const res = await write(groupUuid, body, announce, image)
  expect(res.errors).toBeUndefined()
  return res.data.sendChatGroupMessage
}

const groupsOfCaller = async () => {
  const res: any = await query({ query: chatGroups })
  expect(res.errors).toBeUndefined()
  return res.data.chatGroups
}

const membersOf = (groupUuid: Uuid | string): Promise<any> =>
  query({ query: chatGroupMembers, variables: { groupUuid: groupUuid.toString() } })

const pageOf = async (groupUuid: Uuid, page: { before?: number; limit?: number } = {}) => {
  const res: any = await query({
    query: chatGroupMessages,
    variables: { groupUuid: groupUuid.toString(), ...page },
  })
  expect(res.errors).toBeUndefined()
  return res.data.chatGroupMessages
}

const mute = async (groupUuid: Uuid, muted: boolean) => {
  const res: any = await mutate({
    mutation: setChatGroupMuted,
    variables: { groupUuid: groupUuid.toString(), muted },
  })
  expect(res.errors).toBeUndefined()
  return res.data.setChatGroupMuted
}

const countInMenu = async (groupUuid: Uuid, countsInMenu: boolean) => {
  const res: any = await mutate({
    mutation: setChatGroupCountsInMenu,
    variables: { groupUuid: groupUuid.toString(), countsInMenu },
  })
  expect(res.errors).toBeUndefined()
  return res.data.setChatGroupCountsInMenu
}

const markRead = async (groupUuid: Uuid, upToMessageId: number) => {
  const res: any = await mutate({
    mutation: markChatGroupRead,
    variables: { groupUuid: groupUuid.toString(), upToMessageId },
  })
  expect(res.errors).toBeUndefined()
  return res.data.markChatGroupRead
}

/** Every message and every conversation this server has filed. */
const allMessages = () =>
  AppDatabase.getInstance().getDrizzleDataSource().select().from(chatMessagesTable)
const allConversations = () =>
  AppDatabase.getInstance().getDrizzleDataSource().select().from(chatConversationsTable)

// A picture that decodes, and comes out of the server's encoder as it went in (test/helpers.ts):
// the server stores what it encoded, at the size the decoder found -- TEST_PICTURE_SIZE,
// whatever size the sender gives with it.
const JPEG = Buffer.from(TEST_PICTURE_BASE64, 'base64')
const picture: ChatPicture = { data: JPEG.toString('base64'), width: 800, height: 600 }

/** The group Bibi opens with Bob and Peter -- the one most tests below write in. */
let cafe: any

beforeAll(async () => {
  testEnv = await testEnvironment()
  mutate = testEnv.mutate
  query = testEnv.query
  await cleanDB()
  bibi = await userFactory(testEnv, bibiBloxberg)
  bob = await userFactory(testEnv, bobBaumeister)
  peter = await userFactory(testEnv, peterLustig)
  raeuber = await userFactory(testEnv, raeuberHotzenplotz)
  ottilie = await userFactory(testEnv, {
    alias: 'OttilieG',
    email: 'ottilie@example.org',
    firstName: 'Ottilie',
    lastName: 'Gone',
    emailChecked: true,
    language: 'de',
  })
  // Bibi's contacts: the people she wrote to (KF-012). Räuber is none of hers.
  await loginAs('bibi@bloxberg.de')
  for (const member of [bob, peter, ottilie]) {
    const res: any = await mutate({
      mutation: sendChatMessage,
      variables: { ref: ref(member), body: 'Hallo!', notify: 'NONE' },
    })
    expect(res.errors).toBeUndefined()
  }
  // Ottilie deletes her account; she stays on Bibi's list, as a booking keeps naming her.
  await DbUser.update({ id: ottilie.id }, { deletedAt: new Date() })
  resetToken()
  clearMails()
})

afterAll(async () => {
  await cleanDB()
  await testEnv.db.destroy()
})

describe('ChatGroupResolver without a login', () => {
  it('answers 401', async () => {
    const unauthorized = expect.objectContaining({
      errors: [new GraphQLError('401 Unauthorized')],
    })
    expect(await query({ query: chatGroups })).toEqual(unauthorized)
    expect(await open('Chor', [])).toEqual(unauthorized)
    expect(await write(Uuid.v4(), 'Hallo', false)).toEqual(unauthorized)
    expect(await membersOf(Uuid.v4())).toEqual(unauthorized)
  })
})

describe('opening a group', () => {
  beforeAll(() => loginAs('bibi@bloxberg.de'))
  afterAll(() => resetToken())

  it('makes the caller its owner and the contacts named its members', async () => {
    cafe = await opened('Gradido-Café Berlin', [ref(bob), ref(peter)])
    expect(cafe).toMatchObject({
      title: 'Gradido-Café Berlin',
      communityName: CONFIG.COMMUNITY_NAME,
      createdBy: { gradidoID: bibi.gradidoID, alias: 'BBB' },
      role: 'OWNER',
      memberCount: 3,
      unreadMessages: 0,
      lastMessageAt: null,
      mutedByMe: false,
    })
    expect(cafe.groupUuid).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('mails "you are in the group now" to the two taken in, and not to its owner', async () => {
    await mailsSent()
    const mails = addedMails()
    expect(mails.map((mail) => mail.email).sort()).toEqual(['bob@baumeister.de', 'peter@lustig.de'])
    for (const mail of mails) {
      expect(mail).toMatchObject({
        adderAlias: 'BBB',
        groupTitle: 'Gradido-Café Berlin',
        groupUuid: cafe.groupUuid,
        memberCount: 3,
      })
    }
    clearMails()
  })

  it('keeps the name in one line, and opens a group of the owner alone', async () => {
    const choir = await opened('  Chor \n am   Montag ', [])
    expect(choir).toMatchObject({ title: 'Chor am Montag', role: 'OWNER', memberCount: 1 })
    await mailsSent()
    expect(addedMails()).toEqual([])
  })

  describe('refuses, and files nothing', () => {
    const refused = async (title: string, members: ChatRef[], message: string) => {
      const before = await allConversations()
      const res = await open(title, members)
      expect(res.errors?.[0]?.message).toContain(message)
      expect(await allConversations()).toEqual(before)
      await mailsSent()
      expect(addedMails()).toEqual([])
    }

    it('a name with nothing in it', async () => {
      await refused(' \n ', [ref(bob)], 'CHAT_GROUP_NOT_CREATED: TITLE')
    })

    it('a name of more than a hundred characters', async () => {
      await refused('a'.repeat(101), [ref(bob)], 'CHAT_GROUP_NOT_CREATED: TITLE')
    })

    // ⛔ E-049: only own contacts -- whoever is taken in gets a mail.
    it('somebody who is no contact of the caller', async () => {
      await refused('Chor', [ref(bob), ref(raeuber)], 'CHAT_GROUP_NOT_CREATED: NOT_A_CONTACT')
    })

    it('a member of another community', async () => {
      await refused(
        'Chor',
        [{ communityUuid: Uuid.v4(), gradidoID: bob.gradidoID }],
        'CHAT_GROUP_NOT_CREATED: OTHER_COMMUNITY',
      )
    })

    it('a contact whose account is deleted', async () => {
      await refused('Chor', [ref(ottilie)], 'CHAT_GROUP_NOT_CREATED: UNKNOWN_MEMBER')
    })

    it('more members than a group holds, before a single row is read', async () => {
      const many = Array.from({ length: 100 }, () => ({
        communityUuid: bob.communityUuid,
        gradidoID: Uuid.v4(),
      }))
      await refused('Chor', many, 'Argument Validation Error')
    })
  })
})

describe('the groups of a member', () => {
  afterAll(() => resetToken())

  it('lists the groups the caller is in, with their own part in each', async () => {
    await loginAs('bob@baumeister.de')
    expect(await groupsOfCaller()).toEqual([
      expect.objectContaining({
        groupUuid: cafe.groupUuid,
        title: 'Gradido-Café Berlin',
        role: 'MEMBER',
        memberCount: 3,
        createdBy: { gradidoID: bibi.gradidoID, alias: 'BBB' },
      }),
    ])
  })

  it('lists the newest first -- here the group opened last', async () => {
    await loginAs('bibi@bloxberg.de')
    expect((await groupsOfCaller()).map((group: any) => group.title)).toEqual([
      'Chor am Montag',
      'Gradido-Café Berlin',
    ])
  })

  it('lists none for a member of none', async () => {
    await loginAs('raeuber@hotzenplotz.de')
    expect(await groupsOfCaller()).toEqual([])
  })

  // ⛔ A document may repeat a field under any number of aliases.
  it('answers five lists in one request, and refuses the sixth', async () => {
    await loginAs('bob@baumeister.de')
    const lists = (count: number) =>
      `query { ${Array.from({ length: count }, (_, n) => `list${n}: chatGroups { groupUuid }`).join(' ')} }`
    const five: any = await query({ query: lists(5) })
    expect(five.errors).toBeUndefined()
    const six: any = await query({ query: lists(6) })
    expect(six.errors?.map((error: any) => error.message)).toEqual([
      'Too many chat group lists requested at once',
    ])
  })
})

describe('the members of a group', () => {
  afterAll(() => resetToken())

  // The order is the time each was taken in, and the owner and the others go in within the same
  // millisecond as often as not -- so it is not what is compared here.
  it('names every member with their part, by alias and not by name', async () => {
    await loginAs('bob@baumeister.de')
    const res: any = await membersOf(cafe.groupUuid)
    expect(res.errors).toBeUndefined()
    const members = res.data.chatGroupMembers
    const parts = members.map((member: any) => [member.user.gradidoID, member.role])
    expect(parts.sort()).toEqual(
      [
        [bibi.gradidoID, 'OWNER'],
        [bob.gradidoID, 'MEMBER'],
        [peter.gradidoID, 'MEMBER'],
      ].sort(),
    )
    const owner = members.find((member: any) => member.role === 'OWNER')
    expect(owner.user).toMatchObject({
      alias: 'BBB',
      communityName: CONFIG.COMMUNITY_NAME,
      // NU-019: the real name is the member's own and the moderation's.
      firstName: null,
      lastName: null,
      deletedAt: null,
    })
  })

  // Who is not a member learns nothing about a group, not even that it exists.
  it('answers CHAT_GROUP_NOT_FOUND alike to a non-member and for a group there is none of', async () => {
    await loginAs('raeuber@hotzenplotz.de')
    const notMine: any = await membersOf(cafe.groupUuid)
    const none: any = await membersOf(Uuid.v4())
    expect(notMine.errors?.map((error: any) => error.message)).toEqual(['CHAT_GROUP_NOT_FOUND'])
    expect(none.errors?.map((error: any) => error.message)).toEqual(['CHAT_GROUP_NOT_FOUND'])
  })

  it('refuses something that is no uuid before looking', async () => {
    await loginAs('bob@baumeister.de')
    const res: any = await membersOf('not-a-uuid')
    expect(res.errors?.[0]?.message).toContain('Argument Validation Error')
  })
})

describe('writing in a group', () => {
  afterAll(() => resetToken())

  it('files a message of a member, which carries the group and its writer', async () => {
    await loginAs('bob@baumeister.de')
    const copy = await wrote(cafe.groupUuid, 'Samstag um 14 Uhr?', false)
    expect(copy).toMatchObject({
      mine: true,
      body: 'Samstag um 14 Uhr?',
      subject: null,
      groupUuid: cafe.groupUuid,
      conversationId: cafe.conversationId,
      senderUser: { gradidoID: bob.gradidoID },
      deliveryState: 'DELIVERED',
      notify: 'NONE',
      mailState: null,
    })
    await mailsSent()
    expect(announcements()).toEqual([])
  })

  // The line under the group's name on "Kontakte & Chat" (E-083): its latest message, and who
  // wrote it -- nobody named for the writer's own, the writer for everybody else.
  it("shows the latest message under the group's name, with its writer", async () => {
    const lineOf = async () =>
      (await groupsOfCaller()).find(
        (group: any) => String(group.groupUuid) === String(cafe.groupUuid),
      ).chatPreview
    expect(await lineOf()).toEqual({
      mine: true,
      excerpt: 'Samstag um 14 Uhr?',
      hasImage: false,
      amount: null,
      senderUser: null,
    })
    await loginAs('bibi@bloxberg.de')
    expect(await lineOf()).toMatchObject({
      mine: false,
      excerpt: 'Samstag um 14 Uhr?',
      senderUser: { gradidoID: bob.gradidoID },
    })
    await loginAs('bob@baumeister.de')
  })

  // E-050 F5: an announcement is the owner's and the moderators'.
  it('refuses an announcement from a plain member, and files nothing', async () => {
    const before = await allMessages()
    const res = await write(cafe.groupUuid, 'Alle herhören!', true)
    expect(res.errors?.map((error: any) => error.message)).toEqual([
      'CHAT_MESSAGE_NOT_SENT: NOT_ALLOWED',
    ])
    expect(await allMessages()).toEqual(before)
    await mailsSent()
    expect(announcements()).toEqual([])
  })

  it("mails the owner's announcement to every other member", async () => {
    await loginAs('bibi@bloxberg.de')
    const copy = await wrote(cafe.groupUuid, 'Wir treffen uns im Café.', true)
    // What was asked for, never who got a mail (E-024).
    expect(copy).toMatchObject({ notify: 'EMAIL', mailState: null, announcement: true })
    await mailsSent()
    const mails = announcements()
    expect(mails.map((mail) => mail.email).sort()).toEqual(['bob@baumeister.de', 'peter@lustig.de'])
    expect(mails[0]).toMatchObject({
      senderAlias: 'BBB',
      groupTitle: 'Gradido-Café Berlin',
      groupUuid: cafe.groupUuid,
      memo: 'Wir treffen uns im Café.',
      hasImage: false,
    })
    clearMails()
  })

  // P5b: every member reads the mark -- the mail went to them, or could have -- and still not
  // the sender's wish itself (E-024).
  it('marks the announcement for the other members too, as the only thing of the wish', async () => {
    await loginAs('bob@baumeister.de')
    const page = await pageOf(cafe.groupUuid)
    const announced = page.messages.find(
      (message: any) => message.body === 'Wir treffen uns im Café.',
    )
    expect(announced).toMatchObject({ mine: false, announcement: true, notify: null })
    const plain = page.messages.find((message: any) => message.body === 'Samstag um 14 Uhr?')
    expect(plain).toMatchObject({ announcement: false })
  })

  it('mails no announcement to a member who muted the group', async () => {
    await loginAs('peter@lustig.de')
    expect(await mute(cafe.groupUuid, true)).toBe(true)
    await loginAs('bibi@bloxberg.de')
    await wrote(cafe.groupUuid, 'Bringt Kuchen mit.', true)
    await mailsSent()
    expect(announcements().map((mail) => mail.email)).toEqual(['bob@baumeister.de'])
    clearMails()
  })

  it('files a picture with the message, for the members of the group', async () => {
    const copy = await wrote(cafe.groupUuid, 'Das Café', false, picture)
    expect(copy.images).toEqual([{ imageUuid: expect.any(String), ...TEST_PICTURE_SIZE }])
    const pictureAs = async (email: string) => {
      await loginAs(email)
      const res: any = await query({
        query: chatMessageImage,
        variables: { imageUuid: copy.images[0].imageUuid },
      })
      expect(res.errors).toBeUndefined()
      return res.data.chatMessageImage
    }
    expect(await pictureAs('peter@lustig.de')).toBe(JPEG.toString('base64'))
    expect(await pictureAs('raeuber@hotzenplotz.de')).toBeNull()
  })

  it('refuses a message to a group the caller is not in, and files nothing', async () => {
    await loginAs('raeuber@hotzenplotz.de')
    const before = await allMessages()
    const res = await write(cafe.groupUuid, 'Hallo?', false)
    expect(res.errors?.map((error: any) => error.message)).toEqual(['CHAT_GROUP_NOT_FOUND'])
    expect(await allMessages()).toEqual(before)
  })
})

describe('reading a group', () => {
  afterAll(() => resetToken())

  it('hands out the messages in the order they arrived, each with its writer', async () => {
    await loginAs('peter@lustig.de')
    const page = await pageOf(cafe.groupUuid)
    expect(page.hasMore).toBe(false)
    expect(page.messages.map((message: any) => message.body)).toEqual([
      'Samstag um 14 Uhr?',
      'Wir treffen uns im Café.',
      'Bringt Kuchen mit.',
      'Das Café',
    ])
    expect(page.messages.map((message: any) => message.senderUser.gradidoID)).toEqual([
      bob.gradidoID,
      bibi.gradidoID,
      bibi.gradidoID,
      bibi.gradidoID,
    ])
    expect(
      page.messages.every((message: any) => String(message.groupUuid) === String(cafe.groupUuid)),
    ).toBe(true)
    expect(page.messages.map((message: any) => message.mine)).toEqual([false, false, false, false])
    // ⛔ E-019, E-024: what the writer asked for is theirs to know.
    expect(page.messages.map((message: any) => message.notify)).toEqual([null, null, null, null])
  })

  it("says whether the reader muted the group, and only the reader's mark", async () => {
    expect((await pageOf(cafe.groupUuid)).mutedByMe).toBe(true)
    await loginAs('bob@baumeister.de')
    expect((await pageOf(cafe.groupUuid)).mutedByMe).toBe(false)
  })

  // Chat E-093 gives the two ticks to a conversation of two only: in a group every pointer stays
  // its member's own (E-008, invariant 2).
  it("names nobody's read pointer", async () => {
    expect((await pageOf(cafe.groupUuid)).partnerReadUpTo).toBeNull()
  })

  it('pages backwards from the newest', async () => {
    const newest = await pageOf(cafe.groupUuid, { limit: 2 })
    expect(newest.messages.map((message: any) => message.body)).toEqual([
      'Bringt Kuchen mit.',
      'Das Café',
    ])
    expect(newest.hasMore).toBe(true)
    const older = await pageOf(cafe.groupUuid, { before: newest.messages[0].id, limit: 2 })
    expect(older.messages.map((message: any) => message.body)).toEqual([
      'Samstag um 14 Uhr?',
      'Wir treffen uns im Café.',
    ])
    expect(older.hasMore).toBe(false)
  })

  it('counts as unread the messages of others above the pointer, until they are marked read', async () => {
    await loginAs('peter@lustig.de')
    const [before] = await groupsOfCaller()
    expect(before).toMatchObject({ groupUuid: cafe.groupUuid, unreadMessages: 4 })
    expect(before.lastMessageAt).not.toBeNull()
    const page = await pageOf(cafe.groupUuid)
    expect(await markRead(cafe.groupUuid, page.messages[1].id)).toBe(true)
    expect((await groupsOfCaller())[0].unreadMessages).toBe(2)
    expect(await markRead(cafe.groupUuid, page.messages[3].id)).toBe(true)
    expect((await groupsOfCaller())[0].unreadMessages).toBe(0)
  })

  it("counts none of the writer's own", async () => {
    await loginAs('bob@baumeister.de')
    const group = (await groupsOfCaller()).find(
      (row: any) => String(row.groupUuid) === String(cafe.groupUuid),
    )
    expect(group.unreadMessages).toBe(3)
  })

  it('marks nothing and mutes nothing for a member of another group', async () => {
    await loginAs('raeuber@hotzenplotz.de')
    expect(await markRead(cafe.groupUuid, 1)).toBe(false)
    expect(await mute(cafe.groupUuid, true)).toBe(false)
    expect(await countInMenu(cafe.groupUuid, false)).toBe(false)
    const res: any = await query({
      query: chatGroupMessages,
      variables: { groupUuid: cafe.groupUuid },
    })
    expect(res.errors?.map((error: any) => error.message)).toEqual(['CHAT_GROUP_NOT_FOUND'])
  })

  it('answers ten pages in one request, together with the threads, and refuses the eleventh', async () => {
    await loginAs('bob@baumeister.de')
    const pages = (count: number) =>
      `query ($groupUuid: String!) { ${Array.from(
        { length: count },
        (_, n) => `page${n}: chatGroupMessages(groupUuid: $groupUuid, limit: 1) { hasMore }`,
      ).join(' ')} }`
    const ten: any = await query({ query: pages(10), variables: { groupUuid: cafe.groupUuid } })
    expect(ten.errors).toBeUndefined()
    const eleven: any = await query({ query: pages(11), variables: { groupUuid: cafe.groupUuid } })
    expect(eleven.errors?.map((error: any) => error.message)).toEqual([
      'Too many chat pages requested at once',
    ])
  })
})

describe('the chat beat and the contact list', () => {
  const beat = gql`
    query ($afterId: Int) {
      newChatMessagesSince(afterId: $afterId, limit: 100) {
        unreadConversations
        unreadUncounted
        messages {
          body
          conversationId
          groupUuid
          senderUser {
            gradidoID
          }
        }
      }
    }
  `

  beforeAll(() => loginAs('bob@baumeister.de'))
  afterAll(() => resetToken())

  // ⛔ Falle 1 of the build plan: an empty thread with Bibi would take her group message for one
  // of theirs, were it not for the group it carries.
  it('hands out the messages of a group with the group, and a direct one without', async () => {
    const res: any = await query({ query: beat, variables: { afterId: 0 } })
    expect(res.errors).toBeUndefined()
    const { messages } = res.data.newChatMessagesSince
    const direct = messages.filter((message: any) => message.groupUuid === null)
    const inGroup = messages.filter(
      (message: any) => String(message.groupUuid) === String(cafe.groupUuid),
    )
    expect(direct.map((message: any) => message.body)).toEqual(['Hallo!'])
    expect(direct[0].senderUser).toBeNull()
    expect(inGroup).toHaveLength(4)
    expect(inGroup.every((message: any) => message.conversationId === cafe.conversationId)).toBe(
      true,
    )
    expect(inGroup[1].senderUser).toEqual({ gradidoID: bibi.gradidoID })
  })

  it('counts the group among the conversations with something unread', async () => {
    const res: any = await query({ query: beat, variables: { afterId: null } })
    // The thread with Bibi and the group.
    expect(res.data.newChatMessagesSince.unreadConversations).toBe(2)
  })

  it('counts it apart once the member took it out of the number', async () => {
    expect(await countInMenu(cafe.groupUuid, false)).toBe(true)
    const without: any = await query({ query: beat, variables: { afterId: null } })
    expect(without.data.newChatMessagesSince).toMatchObject({
      unreadConversations: 1,
      unreadUncounted: 1,
    })
    const group = (await groupsOfCaller()).find(
      (row: any) => String(row.groupUuid) === String(cafe.groupUuid),
    )
    expect(group).toMatchObject({ countsInMenu: false, mutedByMe: false, unreadMessages: 3 })
    expect(await countInMenu(cafe.groupUuid, true)).toBe(true)
  })

  // A group makes nobody a contact: a contact is an event two people share (KF-012).
  it('makes nobody a contact', async () => {
    const res: any = await query({ query: contactList, variables: { pageSize: 25 } })
    expect(res.errors).toBeUndefined()
    const contacts = res.data.contactList.contacts.map((row: any) => row.user.gradidoID)
    expect(contacts).toContainEqual(bibi.gradidoID)
    expect(contacts).not.toContainEqual(peter.gradidoID)
  })
})

describe('the members of a group change', () => {
  const roleOf = async (groupUuid: Uuid, member: User) => {
    const res: any = await membersOf(groupUuid)
    expect(res.errors).toBeUndefined()
    return res.data.chatGroupMembers.find(
      (row: any) => String(row.user.gradidoID) === String(member.gradidoID),
    )?.role
  }
  const change = async (mutation: any, variables: Record<string, unknown>) =>
    (await mutate({ mutation, variables })) as any

  beforeAll(async () => {
    // Räuber becomes a contact of Bibi's: she writes to him.
    await loginAs('bibi@bloxberg.de')
    const res: any = await mutate({
      mutation: sendChatMessage,
      variables: { ref: ref(raeuber), body: 'Hallo Räuber!', notify: 'NONE' },
    })
    expect(res.errors).toBeUndefined()
    clearMails()
  })
  afterAll(() => resetToken())

  it('lets the owner take a contact in, who is mailed and finds nothing unread', async () => {
    await loginAs('bibi@bloxberg.de')
    const res = await change(addChatGroupMembers, {
      groupUuid: cafe.groupUuid,
      members: [ref(raeuber), ref(bob)],
    })
    expect(res.errors).toBeUndefined()
    expect(res.data.addChatGroupMembers).toMatchObject({ memberCount: 4 })
    await mailsSent()
    expect(addedMails().map((mail) => mail.email)).toEqual(['raeuber@hotzenplotz.de'])
    expect(addedMails()[0]).toMatchObject({ memberCount: 4, groupUuid: cafe.groupUuid })
    clearMails()

    await loginAs('raeuber@hotzenplotz.de')
    const [group] = await groupsOfCaller()
    expect(group).toMatchObject({ groupUuid: cafe.groupUuid, role: 'MEMBER', unreadMessages: 0 })
    // What was written before he came is there to read.
    expect((await pageOf(cafe.groupUuid)).messages).toHaveLength(4)
  })

  it('lets no plain member take anybody in', async () => {
    await loginAs('bob@baumeister.de')
    const res = await change(addChatGroupMembers, {
      groupUuid: cafe.groupUuid,
      members: [ref(bibi)],
    })
    expect(res.errors?.map((error: any) => error.message)).toEqual([
      'CHAT_GROUP_NOT_CHANGED: NOT_ALLOWED',
    ])
  })

  // Five moderators beside the owner; the refusal of a sixth is kept in
  // ChatGroupResolver.members.test.ts -- this group has three members beside its owner.
  it('lets the owner name every member a moderator, and take the part back', async () => {
    await loginAs('bibi@bloxberg.de')
    for (const member of [bob, peter, raeuber]) {
      const res = await change(setChatGroupModerator, {
        groupUuid: cafe.groupUuid,
        member: ref(member),
        moderator: true,
      })
      expect(res.errors).toBeUndefined()
      expect(res.data.setChatGroupModerator).toBe(true)
    }
    expect(await roleOf(cafe.groupUuid, bob)).toBe('MODERATOR')
    expect(await roleOf(cafe.groupUuid, raeuber)).toBe('MODERATOR')
    const back = await change(setChatGroupModerator, {
      groupUuid: cafe.groupUuid,
      member: ref(raeuber),
      moderator: false,
    })
    expect(back.data.setChatGroupModerator).toBe(true)
    expect(await roleOf(cafe.groupUuid, raeuber)).toBe('MEMBER')
  })

  it('lets a moderator take a plain member out, and no moderator', async () => {
    await loginAs('bob@baumeister.de')
    const moderator = await change(removeChatGroupMember, {
      groupUuid: cafe.groupUuid,
      member: ref(peter),
    })
    expect(moderator.errors?.map((error: any) => error.message)).toEqual([
      'CHAT_GROUP_NOT_CHANGED: NOT_ALLOWED',
    ])
    const member = await change(removeChatGroupMember, {
      groupUuid: cafe.groupUuid,
      member: ref(raeuber),
    })
    expect(member.data.removeChatGroupMember).toBe(true)

    // Out means out: no list, no page, no picture.
    await loginAs('raeuber@hotzenplotz.de')
    expect(await groupsOfCaller()).toEqual([])
    const res: any = await query({
      query: chatGroupMessages,
      variables: { groupUuid: cafe.groupUuid },
    })
    expect(res.errors?.map((error: any) => error.message)).toEqual(['CHAT_GROUP_NOT_FOUND'])
  })

  it('lets a moderator rename the group, for every member', async () => {
    await loginAs('peter@lustig.de')
    const res = await change(renameChatGroup, {
      groupUuid: cafe.groupUuid,
      title: 'Gradido-Café  Mitte',
    })
    expect(res.errors).toBeUndefined()
    expect(res.data.renameChatGroup).toMatchObject({ title: 'Gradido-Café Mitte' })
    await loginAs('bob@baumeister.de')
    expect((await groupsOfCaller())[0].title).toBe('Gradido-Café Mitte')
  })

  // E-050 F4: the longest-standing moderator takes over.
  it("hands the owner's group on when the owner leaves, and keeps who opened it", async () => {
    await loginAs('bibi@bloxberg.de')
    const res = await change(leaveChatGroup, { groupUuid: cafe.groupUuid })
    expect(res.data.leaveChatGroup).toBe(true)
    expect((await groupsOfCaller()).map((group: any) => group.groupUuid)).not.toContainEqual(
      cafe.groupUuid,
    )

    await loginAs('bob@baumeister.de')
    const members: any = await membersOf(cafe.groupUuid)
    const parts = members.data.chatGroupMembers.map((row: any) => row.role).sort()
    expect(parts).toEqual(['MODERATOR', 'OWNER'])
    expect((await groupsOfCaller())[0].createdBy).toEqual({
      gradidoID: bibi.gradidoID,
      alias: 'BBB',
    })
  })

  // coderabbit on #4012: two leaves at the same moment can take out the owner and its successor.
  // Brought about directly here: the group loses its owner, then its moderator leaves.
  it('hands a group left without an owner on at the next leave', async () => {
    await loginAs('bob@baumeister.de')
    const res: any = await membersOf(cafe.groupUuid)
    const rows = res.data.chatGroupMembers
    const owner = rows.find((row: any) => row.role === 'OWNER').user
    const moderator = rows.find((row: any) => row.role === 'MODERATOR').user
    const emailOf = (member: any) =>
      String(member.gradidoID) === String(bob.gradidoID) ? 'bob@baumeister.de' : 'peter@lustig.de'
    await dbUpdateChatConversationMemberRole(
      cafe.conversationId,
      { communityUuid: Uuid.parse(owner.communityUuid), gradidoId: Uuid.parse(owner.gradidoID) },
      'member',
    )
    await loginAs(emailOf(moderator))
    const left = await change(leaveChatGroup, { groupUuid: cafe.groupUuid })
    expect(left.data.leaveChatGroup).toBe(true)
    await loginAs(emailOf(owner))
    const [group] = (await groupsOfCaller()).filter(
      (row: any) => String(row.groupUuid) === String(cafe.groupUuid),
    )
    expect(group).toMatchObject({ role: 'OWNER', memberCount: 1 })
  })

  it('answers false to a member of another group who wants to leave it', async () => {
    await loginAs('raeuber@hotzenplotz.de')
    const res = await change(leaveChatGroup, { groupUuid: cafe.groupUuid })
    expect(res.data.leaveChatGroup).toBe(false)
  })
})

/**
 * EM-013: an address never confirmed, past its grace period, acts outward no more -- opening a
 * group, taking somebody in and writing in one mail others. Reading, asking for quiet and leaving
 * stay.
 */
describe('an unconfirmed account past its grace period', () => {
  let garrick: DbUser
  let group: any

  beforeAll(async () => {
    garrick = await userFactory(testEnv, { ...garrickOllivander, emailChecked: true })
    await loginAs('bibi@bloxberg.de')
    const res: any = await mutate({
      mutation: sendChatMessage,
      variables: { ref: ref(garrick), body: 'Willkommen!', notify: 'NONE' },
    })
    expect(res.errors).toBeUndefined()
    group = await opened('Neu hier', [ref(garrick)])
    await DbUser.update(
      { id: garrick.id },
      { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    )
    await DbUserContact.update({ id: garrick.emailId ?? 0 }, { emailChecked: false })
    await loginAs('garrick@ollivander.com')
  })
  afterAll(() => resetToken())

  it('may neither open a group nor write in one, and nothing is filed', async () => {
    const unauthorized = [new GraphQLError('401 Unauthorized')]
    const conversations = await allConversations()
    const messages = await allMessages()
    expect((await open('Meine', [])).errors).toEqual(unauthorized)
    expect((await write(group.groupUuid, 'Danke!', false)).errors).toEqual(unauthorized)
    expect(await allConversations()).toEqual(conversations)
    expect(await allMessages()).toEqual(messages)
  })

  it('may still read the group and mute it', async () => {
    expect((await pageOf(group.groupUuid)).messages).toEqual([])
    expect(await mute(group.groupUuid, true)).toBe(true)
  })

  // Leaving is self-management, like muting: it takes out the account's own row, mails nobody.
  it('may take nobody in, and may leave', async () => {
    const res: any = await mutate({
      mutation: addChatGroupMembers,
      variables: { groupUuid: group.groupUuid, members: [ref(bibi)] },
    })
    expect(res.errors).toEqual([new GraphQLError('401 Unauthorized')])
    const left: any = await mutate({
      mutation: leaveChatGroup,
      variables: { groupUuid: group.groupUuid },
    })
    expect(left.data.leaveChatGroup).toBe(true)
    expect(await groupsOfCaller()).toEqual([])
  })
})
