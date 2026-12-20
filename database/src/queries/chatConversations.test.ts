// AI-GENERATED — not an architecture reference

// ⛔ All of the runner's functions from here, not only `spyOn`: a file that imports from bun:test
// gets none of them as globals (CI, 08.11.2026: "beforeAll is not defined").
import { afterAll, beforeAll, describe, expect, it, spyOn } from 'bun:test'
import { and, eq, inArray } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { Uuid } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { User as DbUser } from '../entity'
import {
  ChatConversationSelect,
  ChatMessageInsert,
  chatConversationMembersTable,
  chatConversationsTable,
  chatMessagesTable,
} from '../schemas'
import {
  ChatMemberRef,
  dbInsertChatConversationMembers,
  dbUpdateChatConversationMemberLastRead,
  dbUpdateChatConversationMemberMuted,
} from './chatConversationMembers'
import {
  dbCountChatConversationsOfKind,
  dbCountChatConversationsOfKindByWeek,
  dbEnsureDirectChatConversation,
  dbFindChatGroupByUuid,
  dbFindDirectChatConversation,
  dbInsertChatGroup,
  dbSelectChatGroupsByMember,
  dbSelectChatGroupUuids,
  dbSelectDirectChatContactsByMember,
  dbSelectDirectChatPartnersLastRead,
  dbSelectLastOwnDirectMessageAtByPartner,
  dbUpdateChatGroupTitle,
  directChatPairKey,
} from './chatConversations'
import { dbInsertChatMessage } from './chatMessages'

const appDB = AppDatabase.getInstance()
let db: MySql2Database

// Pairs only: the tables carry no foreign key, so no users rows are needed.
const HOME = Uuid.parse('11111111-1111-4111-8111-111111111111')
const OTHER = Uuid.parse('22222222-2222-4222-8222-222222222222')
const ANNA = { communityUuid: HOME, gradidoId: Uuid.parse('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') }
const BEN = { communityUuid: HOME, gradidoId: Uuid.parse('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') }
// Anna's gradido id in another community: another person.
const ANNA_OVER_THERE = { communityUuid: OTHER, gradidoId: ANNA.gradidoId }

const membersOf = (conversationId: number) =>
  db
    .select()
    .from(chatConversationMembersTable)
    .where(eq(chatConversationMembersTable.conversationId, conversationId))

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await db.delete(chatConversationMembersTable)
  await db.delete(chatConversationsTable)
})
afterAll(async () => {
  await db.delete(chatConversationMembersTable)
  await db.delete(chatConversationsTable)
  await appDB.destroy()
})

describe('directChatPairKey', () => {
  it('joins both members as community/member, sorted, with a bar between them', () => {
    expect(directChatPairKey(ANNA, BEN)).toBe(`${HOME}/${ANNA.gradidoId}|${HOME}/${BEN.gradidoId}`)
  })

  it('gives the same key in either order', () => {
    expect(directChatPairKey(BEN, ANNA)).toBe(directChatPairKey(ANNA, BEN))
    expect(directChatPairKey(ANNA_OVER_THERE, ANNA)).toBe(directChatPairKey(ANNA, ANNA_OVER_THERE))
  })

  // The column compares without regard to case, a JavaScript sort does not: the same uuid in
  // capitals must neither sort to the other side nor make another key.
  it('reads a uuid in capitals as the same uuid', () => {
    const shouting = {
      communityUuid: Uuid.parse(HOME.toString().toUpperCase()),
      gradidoId: Uuid.parse(BEN.gradidoId.toString().toUpperCase()),
    }
    expect(directChatPairKey(ANNA, shouting)).toBe(directChatPairKey(ANNA, BEN))
    expect(directChatPairKey(shouting, ANNA)).toBe(directChatPairKey(ANNA, BEN))
  })

  it('keeps members of different communities apart by the whole pair', () => {
    expect(directChatPairKey(ANNA_OVER_THERE, BEN)).not.toBe(directChatPairKey(ANNA, BEN))
  })
})

describe('chatConversations query test', () => {
  it('finds nothing for a pair without a conversation', async () => {
    expect(await dbFindDirectChatConversation(ANNA, BEN)).toBeNull()
  })

  it('opens a direct conversation with both members in it', async () => {
    const conversation = await dbEnsureDirectChatConversation(ANNA, BEN)
    expect(conversation).toMatchObject({
      kind: 'direct',
      directPairKey: directChatPairKey(ANNA, BEN),
      homeCommunityUuid: null,
      title: null,
      createdByCommunityUuid: ANNA.communityUuid,
      createdByGradidoId: ANNA.gradidoId,
    })
    expect(conversation.conversationUuid).toBeInstanceOf(Uuid)
    expect(conversation.createdAt).toBeInstanceOf(Date)

    const members = await membersOf(conversation.id)
    expect(members.map((m) => `${m.communityUuid}/${m.gradidoId}`).sort()).toEqual(
      [`${HOME}/${ANNA.gradidoId}`, `${HOME}/${BEN.gradidoId}`].sort(),
    )
    for (const member of members) {
      expect(member).toMatchObject({ role: 'member', lastReadMessageId: null, mutedAt: null })
    }
  })

  it('finds the same conversation for the pair in both orders', async () => {
    const one = await dbFindDirectChatConversation(ANNA, BEN)
    const other = await dbFindDirectChatConversation(BEN, ANNA)
    expect(one).not.toBeNull()
    expect(other?.id).toBe(one?.id)
  })

  it('keeps one conversation and two members however often and from whichever side', async () => {
    const first = await dbFindDirectChatConversation(ANNA, BEN)
    const again = await dbEnsureDirectChatConversation(ANNA, BEN)
    const answer = await dbEnsureDirectChatConversation(BEN, ANNA)

    expect(again.id).toBe(first?.id)
    expect(answer.id).toBe(first?.id)
    // Whoever wrote first opened it; an answer does not take that over.
    expect(answer.createdByGradidoId).toEqual(ANNA.gradidoId)
    expect(await db.select().from(chatConversationsTable)).toHaveLength(1)
    expect(await membersOf(answer.id)).toHaveLength(2)
  })

  // Two first messages at the same moment, one from each side: the unique key on the pair
  // key keeps them to one conversation, and a statement per member keeps the two inserts of
  // the same members in opposite order from deadlocking (database CI, 23.09.2026). A race
  // that was lost once in seven runs needs more than one chance, so twenty more pairs follow.
  it('opens one conversation for two first messages written at the same moment', async () => {
    const pairs = [
      [ANNA_OVER_THERE, BEN],
      ...Array.from({ length: 20 }, () => [
        { communityUuid: OTHER, gradidoId: Uuid.v4() },
        { communityUuid: HOME, gradidoId: Uuid.v4() },
      ]),
    ]
    for (const [left, right] of pairs) {
      const [one, other] = await Promise.all([
        dbEnsureDirectChatConversation(left, right),
        dbEnsureDirectChatConversation(right, left),
      ])
      expect(other.id).toBe(one.id)
      expect(
        await db
          .select()
          .from(chatConversationsTable)
          .where(eq(chatConversationsTable.directPairKey, directChatPairKey(left, right))),
      ).toHaveLength(1)
      expect(await membersOf(one.id)).toHaveLength(2)
    }
  })

  it('opens another conversation for another pair', async () => {
    const withAnna = await dbFindDirectChatConversation(ANNA, BEN)
    const withAnnaOverThere = await dbFindDirectChatConversation(ANNA_OVER_THERE, BEN)
    expect(withAnnaOverThere?.id).not.toBe(withAnna?.id)
  })

  it('completes the members of a conversation that lost them', async () => {
    const conversation = await dbEnsureDirectChatConversation(ANNA, BEN)
    await db
      .delete(chatConversationMembersTable)
      .where(eq(chatConversationMembersTable.conversationId, conversation.id))

    await dbEnsureDirectChatConversation(BEN, ANNA)

    expect(await membersOf(conversation.id)).toHaveLength(2)
  })

  it('finds the conversation under a uuid written in capitals', async () => {
    const shouting = {
      communityUuid: Uuid.parse(HOME.toString().toUpperCase()),
      gradidoId: Uuid.parse(BEN.gradidoId.toString().toUpperCase()),
    }
    const conversation = await dbFindDirectChatConversation(ANNA, BEN)
    expect((await dbFindDirectChatConversation(shouting, ANNA))?.id).toBe(conversation?.id)
    expect((await dbEnsureDirectChatConversation(shouting, ANNA)).id).toBe(conversation?.id)
  })
})

/**
 * The fourth source of the contact list. Its own people, none of them from the blocks above,
 * so that nothing here depends on what those left behind.
 *
 * ⚠️ Every message carries its own arrival time, set here: a date the default filled in would
 * make first and last the same millisecond, and the test could not tell them apart.
 */
describe('dbSelectDirectChatContactsByMember', () => {
  const at = (day: number) => new Date(Date.UTC(2026, 8, day, 12, 0, 0))
  const member = () => ({ communityUuid: HOME, gradidoId: Uuid.v4() })
  const MIA = member()
  // A member of this community with a users row.
  const NOAH = member()
  // A member of another community this server has no users row for; Mia wrote to her.
  const OLGA = { communityUuid: OTHER, gradidoId: Uuid.v4() }
  // A member of this community whose account is deleted.
  const PIA = member()
  // Somebody only Noah writes to.
  const QUIN = member()
  // Somebody Mia has a conversation with, but no message in it.
  const RUTH = member()

  const userRows: DbUser[] = []
  const withUserRow = async (who: { communityUuid: Uuid; gradidoId: Uuid }, alias: string) => {
    const row = new DbUser()
    row.gradidoID = who.gradidoId
    row.communityUuid = who.communityUuid
    row.alias = alias
    const saved = await row.save()
    userRows.push(saved)
    return saved
  }

  const write = async (
    conversationId: number,
    sender: { communityUuid: Uuid; gradidoId: Uuid },
    day: number,
  ) => {
    const row: ChatMessageInsert = {
      messageUuid: Uuid.v4(),
      conversationId,
      senderCommunityUuid: sender.communityUuid,
      senderGradidoId: sender.gradidoId,
      subject: null,
      body: `day ${day}`,
      notify: 'email',
      deliveryState: 'delivered',
      createdAt: at(day),
    }
    const stored = await dbInsertChatMessage(row)
    if (!stored.success) {
      throw new Error(`fixture: the message of day ${day} was not filed`)
    }
    return stored.value
  }

  const contactsOf = async (who: { communityUuid: Uuid; gradidoId: Uuid }) =>
    Object.fromEntries(
      (await dbSelectDirectChatContactsByMember(who)).map((row) => [row.gradidoId.toString(), row]),
    )

  let noahRow: DbUser
  let piaRow: DbUser
  let noahsSecond: number
  let latestWithNoah: number
  let latestWithOlga: number

  beforeAll(async () => {
    noahRow = await withUserRow(NOAH, 'noahChat')
    piaRow = await withUserRow(PIA, 'piaChat')
    await DbUser.update(piaRow.id, { deletedAt: at(1) })

    // Noah's pair goes in written in capitals: the list must still name him the way his
    // users row does, which is how the booking and referral bundles key him.
    const noahShouting = {
      communityUuid: Uuid.parse(NOAH.communityUuid.toString().toUpperCase()),
      gradidoId: Uuid.parse(NOAH.gradidoId.toString().toUpperCase()),
    }
    const withNoah = await dbEnsureDirectChatConversation(MIA, noahShouting)
    await write(withNoah.id, MIA, 1)
    noahsSecond = (await write(withNoah.id, NOAH, 2)).id
    await write(withNoah.id, NOAH, 3)
    latestWithNoah = (await write(withNoah.id, MIA, 4)).id
    const deleted = await write(withNoah.id, NOAH, 5)
    await db
      .update(chatMessagesTable)
      .set({ deletedAt: at(6) })
      .where(eq(chatMessagesTable.id, deleted.id))

    // Mia wrote to Olga, across the border. Her own copy names Olga by the pair alone; an
    // answer FROM Olga would need a users row for her here, because the receiving server finds
    // the sender by it (SendEmailCommand) -- so without one, this is the shape that occurs.
    const withOlga = await dbEnsureDirectChatConversation(MIA, OLGA)
    latestWithOlga = (await write(withOlga.id, MIA, 7)).id

    const withPia = await dbEnsureDirectChatConversation(PIA, MIA)
    await write(withPia.id, PIA, 8)

    const noahWithQuin = await dbEnsureDirectChatConversation(NOAH, QUIN)
    await write(noahWithQuin.id, QUIN, 9)

    await dbEnsureDirectChatConversation(MIA, RUTH)

    // A group with Mia and Noah in it (P5): not a person, so not a second Noah.
    await db.insert(chatConversationsTable).values({
      conversationUuid: Uuid.v4(),
      kind: 'group',
      homeCommunityUuid: HOME,
      title: 'Saturday market',
      createdByCommunityUuid: MIA.communityUuid,
      createdByGradidoId: MIA.gradidoId,
    })
    const [group] = await db
      .select()
      .from(chatConversationsTable)
      .where(eq(chatConversationsTable.kind, 'group'))
    await db.insert(chatConversationMembersTable).values([
      { conversationId: group.id, ...MIA },
      { conversationId: group.id, ...NOAH },
    ])
    await write(group.id, NOAH, 10)
  })

  afterAll(async () => {
    await db.delete(chatMessagesTable)
    await DbUser.delete(userRows.map((row) => row.id))
  })

  it('names everybody the member has a direct conversation with, each once', async () => {
    const rows = await dbSelectDirectChatContactsByMember(MIA)
    expect(rows.map((row) => row.gradidoId).sort()).toEqual(
      [NOAH.gradidoId, OLGA.gradidoId, PIA.gradidoId].sort(),
    )
  })

  it('takes a partner with a users row from that row, spelling included', async () => {
    const { [NOAH.gradidoId.toString()]: noah } = await contactsOf(MIA)
    expect(noah).toMatchObject({
      linkedUserId: noahRow.id,
      communityUuid: NOAH.communityUuid,
      gradidoId: NOAH.gradidoId,
      alias: 'noahChat',
      deletedAt: null,
    })
  })

  it('brings a partner from another community without a users row, with no name', async () => {
    const { [OLGA.gradidoId.toString()]: olga } = await contactsOf(MIA)
    expect(olga).toMatchObject({
      linkedUserId: null,
      communityUuid: OTHER,
      gradidoId: OLGA.gradidoId,
      alias: null,
      deletedAt: null,
      // Mia's own message: nothing unread.
      unreadChatMessages: 0,
    })
    expect(olga.firstAt.getTime()).toBe(at(7).getTime())
    expect(olga.lastAt.getTime()).toBe(at(7).getTime())
  })

  it('keeps a partner whose account is deleted, with the deletion mark', async () => {
    const { [PIA.gradidoId.toString()]: pia } = await contactsOf(MIA)
    expect(pia.linkedUserId).toBe(piaRow.id)
    expect(pia.deletedAt).toBeInstanceOf(Date)
  })

  it('dates the contact with the first and the latest message, a deleted one not counted', async () => {
    const { [NOAH.gradidoId.toString()]: noah } = await contactsOf(MIA)
    expect(noah.firstAt.getTime()).toBe(at(1).getTime())
    expect(noah.lastAt.getTime()).toBe(at(4).getTime())
  })

  // The message whose beginning the contact list shows under the name (E-083): the latest one,
  // whoever wrote it -- day 4 is Mia's own --, and never one marked deleted (day 5).
  it('points at the latest message of each conversation, a deleted one not counted', async () => {
    const { [NOAH.gradidoId.toString()]: noah, [OLGA.gradidoId.toString()]: olga } =
      await contactsOf(MIA)
    expect(noah.lastMessageId).toBe(latestWithNoah)
    expect(olga.lastMessageId).toBe(latestWithOlga)
    // From the other side the same message.
    expect((await contactsOf(NOAH))[MIA.gradidoId.toString()].lastMessageId).toBe(latestWithNoah)
  })

  it("counts as unread only the other side's messages, and no deleted one", async () => {
    const { [NOAH.gradidoId.toString()]: noah } = await contactsOf(MIA)
    // Days 2 and 3 are Noah's; day 5 is his too, but deleted; days 1 and 4 are Mia's own.
    expect(noah.unreadChatMessages).toBe(2)
    const { [MIA.gradidoId.toString()]: mia } = await contactsOf(NOAH)
    expect(mia.unreadChatMessages).toBe(2)
  })

  it('counts only what lies above the read pointer', async () => {
    const withNoah = await dbFindDirectChatConversation(MIA, NOAH)
    if (!withNoah) {
      throw new Error('fixture: no conversation of Mia and Noah')
    }
    await dbUpdateChatConversationMemberLastRead(withNoah.id, MIA, noahsSecond)
    const { [NOAH.gradidoId.toString()]: noah } = await contactsOf(MIA)
    expect(noah.unreadChatMessages).toBe(1)
    // Noah's own count is his own pointer's business, and his pointer did not move.
    const { [MIA.gradidoId.toString()]: mia } = await contactsOf(NOAH)
    expect(mia.unreadChatMessages).toBe(2)
  })

  it('leaves out the conversations the member is not in', async () => {
    expect(Object.keys(await contactsOf(MIA))).not.toContain(QUIN.gradidoId.toString())
    expect(Object.keys(await contactsOf(NOAH)).sort()).toEqual(
      [MIA.gradidoId.toString(), QUIN.gradidoId.toString()].sort(),
    )
  })

  it('leaves out a conversation without a message, and a group', async () => {
    const rows = await dbSelectDirectChatContactsByMember(MIA)
    expect(rows.map((row) => row.gradidoId)).not.toContain(RUTH.gradidoId)
    expect(rows.filter((row) => row.gradidoId.equals(NOAH.gradidoId))).toHaveLength(1)
    expect((await contactsOf(NOAH))[MIA.gradidoId.toString()].lastAt.getTime()).toBe(
      at(4).getTime(),
    )
  })

  it('answers the same for the member named in capitals, as the column compares', async () => {
    const shouting = {
      communityUuid: Uuid.parse(HOME.toString().toUpperCase()),
      gradidoId: Uuid.parse(MIA.gradidoId.toString().toUpperCase()),
    }
    expect(await dbSelectDirectChatContactsByMember(shouting)).toEqual(
      await dbSelectDirectChatContactsByMember(MIA),
    )
  })

  it('answers nothing for somebody without a conversation', async () => {
    expect(await dbSelectDirectChatContactsByMember(member())).toEqual([])
  })
})

// What answers a thank-you besides a reaction and Gradido sent back (F E-046): when the member last wrote to
// each partner. Members of their own, and the block takes away what it wrote: the blocks below
// count conversations and messages.
describe('dbSelectLastOwnDirectMessageAtByPartner', () => {
  const at = (day: number) => new Date(Date.UTC(2026, 9, day, 12, 0, 0))
  const member = () => ({ communityUuid: HOME, gradidoId: Uuid.v4() })
  // Whose list it is.
  const TOM = member()
  // Both wrote: Tom last on day 4, Ute after him on day 5.
  const UTE = member()
  // Only Vera wrote.
  const VERA = member()
  // Tom's newest message to Will is deleted; the one before it counts.
  const WILL = member()
  // Tom's only message to Xaver is deleted.
  const XAVER = member()
  // No conversation with Tom; the two are in a group, where Tom wrote.
  const YARA = member()
  // Nobody Tom ever wrote to: in another community, with nothing between them.
  const ZOE = { communityUuid: OTHER, gradidoId: Uuid.v4() }

  const conversationIds: number[] = []
  const opened = async (a: ChatMemberRef, b: ChatMemberRef) => {
    const conversation = await dbEnsureDirectChatConversation(a, b)
    conversationIds.push(conversation.id)
    return conversation
  }
  const write = async (conversationId: number, sender: ChatMemberRef, day: number) => {
    const stored = await dbInsertChatMessage({
      messageUuid: Uuid.v4(),
      conversationId,
      senderCommunityUuid: sender.communityUuid,
      senderGradidoId: sender.gradidoId,
      subject: null,
      body: `day ${day}`,
      notify: 'email',
      deliveryState: 'delivered',
      createdAt: at(day),
    })
    if (!stored.success) {
      throw new Error(`fixture: the message of day ${day} was not filed`)
    }
    return stored.value
  }
  const deleteMessage = (id: number, day: number) =>
    db
      .update(chatMessagesTable)
      .set({ deletedAt: at(day) })
      .where(eq(chatMessagesTable.id, id))
  const lastOwnOf = async (who: ChatMemberRef, partners: ChatMemberRef[]) =>
    Object.fromEntries(
      (await dbSelectLastOwnDirectMessageAtByPartner(who, partners)).map((entry) => [
        entry.partner.gradidoId.toString(),
        entry.lastOwnMessageAt.getTime(),
      ]),
    )

  beforeAll(async () => {
    const withUte = await opened(TOM, UTE)
    await write(withUte.id, TOM, 1)
    await write(withUte.id, UTE, 2)
    await write(withUte.id, TOM, 4)
    await write(withUte.id, UTE, 5)

    const withVera = await opened(VERA, TOM)
    await write(withVera.id, VERA, 3)

    const withWill = await opened(TOM, WILL)
    await write(withWill.id, TOM, 6)
    await deleteMessage((await write(withWill.id, TOM, 7)).id, 8)

    const withXaver = await opened(TOM, XAVER)
    await deleteMessage((await write(withXaver.id, TOM, 9)).id, 10)

    // A group with Tom and Yara in it, Tom wrote there. It carries the key their direct
    // conversation would have -- a key no writer gives a group, and the schema does not refuse.
    await db.insert(chatConversationsTable).values({
      conversationUuid: Uuid.v4(),
      kind: 'group',
      homeCommunityUuid: HOME,
      directPairKey: directChatPairKey(TOM, YARA),
      title: 'Tuesday choir',
      createdByCommunityUuid: TOM.communityUuid,
      createdByGradidoId: TOM.gradidoId,
    })
    const [group] = await db
      .select()
      .from(chatConversationsTable)
      .where(eq(chatConversationsTable.title, 'Tuesday choir'))
    conversationIds.push(group.id)
    await db.insert(chatConversationMembersTable).values([
      { conversationId: group.id, ...TOM },
      { conversationId: group.id, ...YARA },
    ])
    await write(group.id, TOM, 11)
  })

  afterAll(async () => {
    await db
      .delete(chatMessagesTable)
      .where(inArray(chatMessagesTable.conversationId, conversationIds))
    await db
      .delete(chatConversationMembersTable)
      .where(inArray(chatConversationMembersTable.conversationId, conversationIds))
    await db
      .delete(chatConversationsTable)
      .where(inArray(chatConversationsTable.id, conversationIds))
  })

  it("dates a partner by the newest message the member wrote them, the partner's later one not counted", async () => {
    expect(await lastOwnOf(TOM, [UTE])).toEqual({ [UTE.gradidoId.toString()]: at(4).getTime() })
    // From the other side, the other one's own.
    expect(await lastOwnOf(UTE, [TOM])).toEqual({ [TOM.gradidoId.toString()]: at(5).getTime() })
  })

  it('answers for several partners at once, each from their own conversation', async () => {
    expect(await lastOwnOf(TOM, [UTE, WILL, VERA])).toEqual({
      [UTE.gradidoId.toString()]: at(4).getTime(),
      [WILL.gradidoId.toString()]: at(6).getTime(),
    })
  })

  it('leaves out a partner only the partner wrote to', async () => {
    expect(await lastOwnOf(TOM, [VERA])).toEqual({})
    expect(await lastOwnOf(VERA, [TOM])).toEqual({ [TOM.gradidoId.toString()]: at(3).getTime() })
  })

  it('counts no message marked deleted: the one before counts, and none is none', async () => {
    expect(await lastOwnOf(TOM, [WILL, XAVER])).toEqual({
      [WILL.gradidoId.toString()]: at(6).getTime(),
    })
  })

  it('leaves out a partner without a conversation, and a group with both in it', async () => {
    expect(await lastOwnOf(TOM, [YARA, ZOE])).toEqual({})
  })

  it('finds a partner named in capitals, and hands back the partner as it was handed in', async () => {
    const shouting = {
      communityUuid: Uuid.parse(HOME.toString().toUpperCase()),
      gradidoId: Uuid.parse(UTE.gradidoId.toString().toUpperCase()),
    }
    const found = await dbSelectLastOwnDirectMessageAtByPartner(TOM, [shouting])
    expect(found).toHaveLength(1)
    expect(found[0].partner).toBe(shouting)
    expect(found[0].lastOwnMessageAt.getTime()).toBe(at(4).getTime())
  })

  it('answers the same for the member named in capitals, as the columns compare', async () => {
    const shouting = {
      communityUuid: Uuid.parse(HOME.toString().toUpperCase()),
      gradidoId: Uuid.parse(TOM.gradidoId.toString().toUpperCase()),
    }
    expect(await lastOwnOf(shouting, [UTE, WILL])).toEqual(await lastOwnOf(TOM, [UTE, WILL]))
  })

  it('asks nothing for no partner', async () => {
    const asked = spyOn(AppDatabase.getInstance(), 'getDrizzleDataSource')
    try {
      expect(await dbSelectLastOwnDirectMessageAtByPartner(TOM, [])).toEqual([])
      expect(asked).not.toHaveBeenCalled()
      // The spy sees the statement where there is one to send.
      await dbSelectLastOwnDirectMessageAtByPartner(TOM, [UTE])
      expect(asked).toHaveBeenCalled()
    } finally {
      asked.mockRestore()
    }
  })
})

/**
 * How far a partner has read in the direct conversation with the member (Chat E-093): the
 * partner's pointer there and nobody else's -- not the member's own, not one in a conversation the
 * member is not in, not one in a group.
 */
describe('dbSelectDirectChatPartnersLastRead', () => {
  // Letters in every pair, not digits only: the capitals below have to change something.
  const COMMUNITY = Uuid.parse('cafecafe-cafe-4afe-8afe-cafecafecafe')
  const pairOf = (gradidoId: Uuid): ChatMemberRef => ({ communityUuid: COMMUNITY, gradidoId })
  // Whose question it is. Has read Bibi's messages up to 12.
  const PETER = pairOf(Uuid.parse('fefefefe-fefe-4efe-8efe-fefefefefefe'))
  // Has read Peter's messages up to 17 -- and further in a group with him.
  const BIBI = pairOf(Uuid.parse('bdbdbdbd-bdbd-4dbd-8dbd-bdbdbdbdbdbd'))
  // In a conversation with Peter, has read nothing yet.
  const DORA = pairOf(Uuid.parse('dadadada-dada-4ada-8ada-dadadadadada'))
  // In no conversation with Bibi; asks about her all the same.
  const CARLA = pairOf(Uuid.parse('cacacaca-caca-4aca-8aca-cacacacacaca'))
  // No conversation with Peter; the two are in a group that carries the key theirs would have.
  const EMIL = pairOf(Uuid.parse('ebebebeb-ebeb-4beb-8beb-ebebebebebeb'))

  const conversationIds: number[] = []
  const pointTo = (conversationId: number, who: ChatMemberRef, upTo: number) =>
    db
      .update(chatConversationMembersTable)
      .set({ lastReadMessageId: upTo })
      .where(
        and(
          eq(chatConversationMembersTable.conversationId, conversationId),
          eq(chatConversationMembersTable.communityUuid, who.communityUuid),
          eq(chatConversationMembersTable.gradidoId, who.gradidoId),
        ),
      )
  /** Each entry as [partner, pointer], in a fixed order -- a second entry for a partner shows. */
  const readOf = async (who: ChatMemberRef, partners: ChatMemberRef[]) =>
    (await dbSelectDirectChatPartnersLastRead(who, partners))
      .map((entry) => [entry.partner.gradidoId, entry.lastReadMessageId])
      .sort()

  beforeAll(async () => {
    const withBibi = await dbEnsureDirectChatConversation(PETER, BIBI)
    const withDora = await dbEnsureDirectChatConversation(DORA, PETER)
    conversationIds.push(withBibi.id, withDora.id)
    await pointTo(withBibi.id, BIBI, 17)
    await pointTo(withBibi.id, PETER, 12)

    const group = await dbInsertChatGroup({
      groupUuid: Uuid.v4(),
      title: 'Read receipts',
      homeCommunityUuid: COMMUNITY,
      createdBy: PETER,
    })
    conversationIds.push(group.id)
    await dbInsertChatConversationMembers(group.id, [PETER, BIBI])
    await pointTo(group.id, BIBI, 40)

    // A group with the key Peter's direct conversation with Emil would have -- a key no writer
    // gives a group, and the schema does not refuse.
    await db.insert(chatConversationsTable).values({
      conversationUuid: Uuid.v4(),
      kind: 'group',
      homeCommunityUuid: COMMUNITY,
      directPairKey: directChatPairKey(PETER, EMIL),
      title: 'Keyed like a pair',
      createdByCommunityUuid: PETER.communityUuid,
      createdByGradidoId: PETER.gradidoId,
    })
    const [keyed] = await db
      .select()
      .from(chatConversationsTable)
      .where(eq(chatConversationsTable.title, 'Keyed like a pair'))
    conversationIds.push(keyed.id)
    await dbInsertChatConversationMembers(keyed.id, [PETER, EMIL])
    await pointTo(keyed.id, EMIL, 50)
  })

  afterAll(async () => {
    await db
      .delete(chatConversationMembersTable)
      .where(inArray(chatConversationMembersTable.conversationId, conversationIds))
    await db
      .delete(chatConversationsTable)
      .where(inArray(chatConversationsTable.id, conversationIds))
  })

  it("gives each partner's pointer in the conversation with the member, null where they read nothing", async () => {
    expect(await readOf(PETER, [BIBI, DORA])).toEqual([
      [BIBI.gradidoId, 17],
      [DORA.gradidoId, null],
    ])
  })

  it("never the member's own: from the other side, the other one's", async () => {
    expect(await readOf(BIBI, [PETER])).toEqual([[PETER.gradidoId, 12]])
  })

  it('leaves out a partner without a conversation, whatever they read with somebody else', async () => {
    expect(await readOf(CARLA, [BIBI])).toEqual([])
  })

  it('takes nothing from a group with both in it, also from one that carries their key', async () => {
    expect(await readOf(PETER, [EMIL])).toEqual([])
    expect(await readOf(PETER, [BIBI])).toEqual([[BIBI.gradidoId, 17]])
  })

  it('finds a partner named in capitals, and hands back the partner as it was handed in', async () => {
    const shouting = {
      communityUuid: Uuid.parse(COMMUNITY.toString().toUpperCase()),
      gradidoId: Uuid.parse(BIBI.gradidoId.toString().toUpperCase()),
    }
    const found = await dbSelectDirectChatPartnersLastRead(PETER, [shouting])
    expect(found).toEqual([{ partner: shouting, lastReadMessageId: 17 }])
    expect(found[0].partner).toBe(shouting)
  })

  it("never the member's own for the member named in capitals, as the columns compare", async () => {
    const shouting = {
      communityUuid: Uuid.parse(COMMUNITY.toString().toUpperCase()),
      gradidoId: Uuid.parse(PETER.gradidoId.toString().toUpperCase()),
    }
    expect(await readOf(shouting, [BIBI])).toEqual([[BIBI.gradidoId, 17]])
  })

  it('asks nothing for no partner', async () => {
    const asked = spyOn(AppDatabase.getInstance(), 'getDrizzleDataSource')
    try {
      expect(await dbSelectDirectChatPartnersLastRead(PETER, [])).toEqual([])
      expect(asked).not.toHaveBeenCalled()
      // The spy sees the statement where there is one to send.
      await dbSelectDirectChatPartnersLastRead(PETER, [BIBI])
      expect(asked).toHaveBeenCalled()
    } finally {
      asked.mockRestore()
    }
  })
})

describe('groups (P5)', () => {
  // Members of their own, so that the conversations of the tests above stay out of the answers.
  const CARL = {
    communityUuid: HOME,
    gradidoId: Uuid.parse('cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  }
  const DORA = {
    communityUuid: HOME,
    gradidoId: Uuid.parse('dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
  }
  const EMIL = {
    communityUuid: HOME,
    gradidoId: Uuid.parse('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),
  }
  let cafe: ChatConversationSelect
  let choir: ChatConversationSelect
  let carlWithEmil: ChatConversationSelect

  const write = async (conversationId: number, sender: ChatMemberRef, body: string) => {
    const stored = await dbInsertChatMessage({
      messageUuid: Uuid.v4(),
      conversationId,
      senderCommunityUuid: sender.communityUuid,
      senderGradidoId: sender.gradidoId,
      subject: null,
      body,
      notify: 'none',
      deliveryState: 'delivered',
    })
    if (!stored.success) {
      throw stored.error
    }
    return stored.value
  }
  const groupsOf = async (member: ChatMemberRef) => dbSelectChatGroupsByMember(member)

  beforeAll(async () => {
    cafe = await dbInsertChatGroup({
      groupUuid: Uuid.v4(),
      title: 'Gradido-Café Berlin',
      homeCommunityUuid: HOME,
      createdBy: CARL,
    })
    await dbInsertChatConversationMembers(cafe.id, [CARL], 'owner')
    await dbInsertChatConversationMembers(cafe.id, [DORA, EMIL])
    choir = await dbInsertChatGroup({
      groupUuid: Uuid.v4(),
      title: 'Chor',
      homeCommunityUuid: HOME,
      createdBy: DORA,
    })
    await dbInsertChatConversationMembers(choir.id, [DORA], 'owner')
    carlWithEmil = await dbEnsureDirectChatConversation(CARL, EMIL)
  })
  afterAll(async () => {
    await db.delete(chatMessagesTable)
  })

  it('opens a group with its title, its home and its founder, and no pair key', () => {
    expect(cafe).toMatchObject({
      kind: 'group',
      title: 'Gradido-Café Berlin',
      homeCommunityUuid: HOME,
      directPairKey: null,
      createdByCommunityUuid: CARL.communityUuid,
      createdByGradidoId: CARL.gradidoId,
    })
  })

  it('finds a group by its uuid, written in capitals too', async () => {
    expect((await dbFindChatGroupByUuid(cafe.conversationUuid))?.id).toBe(cafe.id)
    expect(
      (await dbFindChatGroupByUuid(Uuid.parse(cafe.conversationUuid.toString().toUpperCase())))?.id,
    ).toBe(cafe.id)
  })

  it('finds no group under the uuid of a direct conversation, nor under an unknown one', async () => {
    expect(await dbFindChatGroupByUuid(carlWithEmil.conversationUuid)).toBeNull()
    expect(await dbFindChatGroupByUuid(Uuid.v4())).toBeNull()
  })

  it('refuses a second group under the same uuid', async () => {
    await expect(
      dbInsertChatGroup({
        groupUuid: cafe.conversationUuid,
        title: 'Again',
        homeCommunityUuid: HOME,
        createdBy: DORA,
      }),
    ).rejects.toThrow()
    expect((await dbFindChatGroupByUuid(cafe.conversationUuid))?.title).toBe('Gradido-Café Berlin')
  })

  it('renames a group, and never a direct conversation', async () => {
    expect(await dbUpdateChatGroupTitle(choir.id, 'Chor am Montag')).toEqual({ success: true })
    expect((await dbFindChatGroupByUuid(choir.conversationUuid))?.title).toBe('Chor am Montag')
    // The name it has already: a success, as mysql2 counts the matched row.
    expect(await dbUpdateChatGroupTitle(choir.id, 'Chor am Montag')).toEqual({ success: true })

    const refused = await dbUpdateChatGroupTitle(carlWithEmil.id, 'A direct conversation')
    expect(refused.success).toBe(false)
    const [direct] = await db
      .select()
      .from(chatConversationsTable)
      .where(eq(chatConversationsTable.id, carlWithEmil.id))
    expect(direct.title).toBeNull()
  })

  it('names the groups among conversation ids by their uuid, and leaves out the rest', async () => {
    const uuids = await dbSelectChatGroupUuids([
      cafe.id,
      carlWithEmil.id,
      choir.id,
      cafe.id,
      999999,
    ])
    expect([...uuids.entries()].sort(([a], [b]) => a - b)).toEqual([
      [cafe.id, cafe.conversationUuid],
      [choir.id, choir.conversationUuid],
    ])
    expect((await dbSelectChatGroupUuids([])).size).toBe(0)
  })

  it("names the groups the member is in, with the member's role, and no direct conversation", async () => {
    const carls = await groupsOf(CARL)
    expect(carls.map((group) => [group.groupUuid, group.role])).toEqual([
      [cafe.conversationUuid, 'owner'],
    ])
    // Two groups without a message yet: the one opened later first.
    const doras = await groupsOf(DORA)
    expect(doras.map((group) => [group.title, group.role])).toEqual([
      ['Chor am Montag', 'owner'],
      ['Gradido-Café Berlin', 'member'],
    ])
    expect(await groupsOf({ communityUuid: HOME, gradidoId: Uuid.v4() })).toEqual([])
  })

  it('names who opened each group, for every member', async () => {
    const doras = await groupsOf(DORA)
    expect(
      doras.map((group) => [group.title, group.createdByCommunityUuid, group.createdByGradidoId]),
    ).toEqual([
      ['Chor am Montag', DORA.communityUuid, DORA.gradidoId],
      ['Gradido-Café Berlin', CARL.communityUuid, CARL.gradidoId],
    ])
  })

  it('counts the members, and as unread the messages of others above the pointer', async () => {
    const fromCarl = await write(cafe.id, CARL, 'Samstag um 14 Uhr?')
    const fromDora = await write(cafe.id, DORA, 'Ich komme.')
    const fromEmil = await write(cafe.id, EMIL, 'Ich auch.')

    const [carlsCafe] = await groupsOf(CARL)
    expect(carlsCafe).toMatchObject({ memberCount: 3, unreadMessages: 2 })
    const doras = await groupsOf(DORA)
    expect(doras.find((group) => group.id === cafe.id)).toMatchObject({ unreadMessages: 2 })

    await dbUpdateChatConversationMemberLastRead(cafe.id, CARL, fromDora.id)
    expect((await groupsOf(CARL))[0].unreadMessages).toBe(1)

    // A message marked deleted counts for nothing, nor dates the group.
    await db
      .update(chatMessagesTable)
      .set({ deletedAt: new Date() })
      .where(eq(chatMessagesTable.id, fromEmil.id))
    const [afterDeletion] = await groupsOf(CARL)
    expect(afterDeletion.unreadMessages).toBe(0)
    expect(afterDeletion.lastMessageAt?.getTime()).toBe(fromDora.createdAt.getTime())
    // The line under the group's name (E-083) shows the same message, not the deleted one.
    expect(afterDeletion.lastMessageId).toBe(fromDora.id)
    expect(fromCarl.id).toBeLessThan(fromDora.id)
  })

  it('leaves the date of the latest message empty for a group without one', async () => {
    const doras = await groupsOf(DORA)
    const silent = doras.find((group) => group.id === choir.id)
    expect(silent?.lastMessageAt).toBeNull()
    expect(silent?.lastMessageId).toBeNull()
  })

  it('puts the group with the latest message first', async () => {
    const rehearsal = await write(choir.id, DORA, 'Probe am Montag')
    const doras = await groupsOf(DORA)
    expect(doras.map((group) => group.id)).toEqual([choir.id, cafe.id])
    expect(doras[0].lastMessageId).toBe(rehearsal.id)
  })

  it("carries the member's own mute mark, and nobody else's", async () => {
    const mutedAt = new Date('2026-09-29T08:00:00.000Z')
    await dbUpdateChatConversationMemberMuted(cafe.id, DORA, mutedAt)
    const doras = await groupsOf(DORA)
    expect(doras.find((group) => group.id === cafe.id)?.mutedAt?.getTime()).toBe(mutedAt.getTime())
    expect((await groupsOf(CARL))[0].mutedAt).toBeNull()
  })
})

// The counts of the admin's start page. Every conversation is opened at its moment, and every
// moment is days away from one `now` -- far enough from the moments the counts start at that
// the seconds a test runs change nothing.
describe('dbCountChatConversationsOfKind', () => {
  const now = Date.now()
  const daysAgo = (days: number): Date => new Date(now - days * 24 * 60 * 60 * 1000)

  const open = (kind: 'direct' | 'group', days: number) =>
    db.insert(chatConversationsTable).values({
      conversationUuid: Uuid.v4(),
      kind,
      // A pair key for a direct conversation, as directChatPairKey writes one; none for a group.
      directPairKey: kind === 'direct' ? `${HOME}/${Uuid.v4()}|${HOME}/${Uuid.v4()}` : null,
      homeCommunityUuid: kind === 'group' ? HOME : null,
      title: kind === 'group' ? `Gruppe ${days}` : null,
      createdByCommunityUuid: ANNA.communityUuid,
      createdByGradidoId: ANNA.gradidoId,
      createdAt: daysAgo(days),
    })

  beforeAll(async () => {
    await db.delete(chatConversationMembersTable)
    await db.delete(chatConversationsTable)
    // Two direct conversations, yesterday and forty days ago; two groups, ten and forty days ago.
    await open('direct', 1)
    await open('direct', 40)
    await open('group', 10)
    await open('group', 40)
  })

  it('counts the conversations of one kind opened, once from each moment on', async () => {
    const moments = [daysAgo(5), daysAgo(20), null]
    expect(await dbCountChatConversationsOfKind('direct', moments)).toEqual([1, 1, 2])
    expect(await dbCountChatConversationsOfKind('group', moments)).toEqual([0, 1, 2])
  })

  it('refuses to count without a moment', async () => {
    await expect(dbCountChatConversationsOfKind('direct', [])).rejects.toThrow()
  })
})

// The same by calendar week, from Monday 7 September 2026: two direct conversations in its
// week -- one at its very last moment --, none in the week after, one in the week of 21
// September, one in the week before the first; and a group in the first week.
describe('dbCountChatConversationsOfKindByWeek', () => {
  const from = new Date('2026-09-07T00:00:00.000Z')

  const openAt = (kind: 'direct' | 'group', moment: string) =>
    db.insert(chatConversationsTable).values({
      conversationUuid: Uuid.v4(),
      kind,
      directPairKey: kind === 'direct' ? `${HOME}/${Uuid.v4()}|${HOME}/${Uuid.v4()}` : null,
      homeCommunityUuid: kind === 'group' ? HOME : null,
      title: kind === 'group' ? `Gruppe ${moment}` : null,
      createdByCommunityUuid: ANNA.communityUuid,
      createdByGradidoId: ANNA.gradidoId,
      createdAt: new Date(moment),
    })

  beforeAll(async () => {
    await db.delete(chatConversationMembersTable)
    await db.delete(chatConversationsTable)
    await openAt('direct', '2026-09-07T00:00:00.000Z')
    await openAt('direct', '2026-09-13T23:59:59.999Z')
    await openAt('direct', '2026-09-23T12:00:00.000Z')
    await openAt('direct', '2026-09-02T12:00:00.000Z')
    await openAt('group', '2026-09-09T12:00:00.000Z')
  })

  it('counts the conversations of one kind opened in each week, from the Monday it is given on', async () => {
    expect(await dbCountChatConversationsOfKindByWeek('direct', from)).toEqual([
      { weekStart: '2026-09-07', n: 2 },
      { weekStart: '2026-09-21', n: 1 },
    ])
    expect(await dbCountChatConversationsOfKindByWeek('group', from)).toEqual([
      { weekStart: '2026-09-07', n: 1 },
    ])
  })
})
