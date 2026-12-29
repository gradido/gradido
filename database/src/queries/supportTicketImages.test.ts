// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { Uuid } from 'shared'
import { AppDatabase, DrizzleTransaction, drizzleDb } from '../AppDatabase'
import {
  SupportTicketMessageType,
  supportTicketImagesTable,
  supportTicketMessagesTable,
  supportTicketsTable,
} from '../schemas'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import {
  dbInsertSupportTicketImage,
  dbSelectSupportTicketImageInScope,
  dbSelectSupportTicketImageOfOwner,
} from './supportTicketImages'
import {
  dbInsertSupportTicketMessage,
  dbSelectSupportTicketDialogOfOwner,
  dbSelectSupportTicketThread,
} from './supportTicketMessages'
import {
  dbInsertSupportTicket,
  dbSelectSupportTicketsInScope,
  dbSelectSupportTicketsOfUser,
  SupportTicketScope,
} from './supportTickets'

const appDB = AppDatabase.getInstance()

// No foreign keys: a number is all a member needs here.
const BIBI = 7001
const BOB = 7002
const PETER = 7003
const AT = new Date('2026-12-29T08:00:00.000Z')

const EVERYTHING: SupportTicketScope = {
  tags: [],
  seesAllCreationGroups: true,
  seesUntagged: true,
}
const NOTHING: SupportTicketScope = { tags: [], seesAllCreationGroups: false, seesUntagged: false }

const OF_REQUEST = Uuid.parse('50000000-0000-4000-8000-000000000001')
const OF_ANSWER = Uuid.parse('50000000-0000-4000-8000-000000000002')
const OF_NOTE = Uuid.parse('50000000-0000-4000-8000-000000000003')
const NOWHERE = Uuid.parse('50000000-0000-4000-8000-000000000004')

// The last byte tells the pictures apart, so that a query that hands back another cannot pass.
const jpeg = (mark: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, mark, 0xff, 0xd9])

const inTransaction = <T>(work: (tx: DrizzleTransaction) => Promise<T>): Promise<T> =>
  drizzleDb().transaction(work)

let ticketId: number
let answerId: number
let noteId: number

const picture = (
  imageUuid: Uuid,
  mark: number,
  supportTicketMessageId?: number,
  tx?: DrizzleTransaction,
) => {
  const row = {
    imageUuid,
    supportTicketId: ticketId,
    supportTicketMessageId,
    width: 400 + mark,
    height: 300,
    image: jpeg(mark),
    mimeType: 'image/jpeg',
  }
  return tx
    ? dbInsertSupportTicketImage(row, tx)
    : inTransaction((own) => dbInsertSupportTicketImage(row, own))
}

const writes = (userId: number, type: SupportTicketMessageType) =>
  inTransaction((tx) =>
    dbInsertSupportTicketMessage(
      {
        supportTicketId: ticketId,
        userId,
        message: type,
        type,
        isModerator: userId === PETER,
        createdAt: AT,
      },
      tx,
    ),
  )

beforeAll(async () => {
  await appDB.init()
  await dbDeleteAllRowsExceptMigrations()
  ticketId = await inTransaction((tx) =>
    dbInsertSupportTicket(
      { userId: BIBI, creationGroupId: null, text: 'Hilfe', createdAt: AT },
      tx,
    ),
  )
  answerId = await writes(PETER, 'DIALOG')
  noteId = await writes(PETER, 'MODERATOR')
  await picture(OF_REQUEST, 1)
  await picture(OF_ANSWER, 2, answerId)
  await picture(OF_NOTE, 3, noteId)
})

afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})

describe('supportTicketImages query test', () => {
  it('names the picture of the words in both lists, by what to fetch it and its size', async () => {
    const image = { imageUuid: OF_REQUEST, width: 401, height: 300 }
    const own = await dbSelectSupportTicketsOfUser(BIBI, 0, 25)
    expect(own.tickets).toEqual([expect.objectContaining({ id: ticketId, image })])
    const listed = await dbSelectSupportTicketsInScope(
      ['OPEN'],
      EVERYTHING,
      { words: [], group: null, hideResubmissionsAfter: null },
      0,
      25,
    )
    expect(listed).toMatchObject({ count: 1, tickets: [{ id: ticketId, image }] })
  })

  it('names the pictures of a thread, each with its message', async () => {
    const answer = { imageUuid: OF_ANSWER, width: 402, height: 300 }
    expect(await dbSelectSupportTicketDialogOfOwner(ticketId, BIBI)).toEqual([
      expect.objectContaining({ id: answerId, image: answer }),
    ])
    expect((await dbSelectSupportTicketThread(ticketId)).map(({ image }) => image)).toEqual([
      answer,
      { imageUuid: OF_NOTE, width: 403, height: 300 },
    ])
  })

  it('takes one picture for the words and one for each message', async () => {
    await expect(picture(NOWHERE, 9)).rejects.toThrow()
    await expect(picture(NOWHERE, 9, answerId)).rejects.toThrow()
    expect(await drizzleDb().select().from(supportTicketImagesTable)).toHaveLength(3)
  })

  it('is gone with the transaction that files the words', async () => {
    await expect(
      inTransaction(async (tx) => {
        await picture(NOWHERE, 9, noteId + 1000, tx)
        throw new Error('the words were not filed')
      }),
    ).rejects.toThrow('the words were not filed')
    expect(
      await drizzleDb()
        .select()
        .from(supportTicketImagesTable)
        .where(eq(supportTicketImagesTable.imageUuid, NOWHERE)),
    ).toEqual([])
  })

  describe('for the member who asked', () => {
    it('hands out that of the words and that of an answer', async () => {
      expect(await dbSelectSupportTicketImageOfOwner(OF_REQUEST, BIBI)).toEqual(jpeg(1))
      expect(await dbSelectSupportTicketImageOfOwner(OF_ANSWER, BIBI)).toEqual(jpeg(2))
    })

    it('hands out none of a note, none that is not there, and nothing to another member', async () => {
      expect(await dbSelectSupportTicketImageOfOwner(OF_NOTE, BIBI)).toBeNull()
      expect(await dbSelectSupportTicketImageOfOwner(NOWHERE, BIBI)).toBeNull()
      expect(await dbSelectSupportTicketImageOfOwner(OF_REQUEST, BOB)).toBeNull()
      expect(await dbSelectSupportTicketImageOfOwner(OF_ANSWER, PETER)).toBeNull()
    })

    it('hands out none of a message whose row is gone', async () => {
      const lost = await writes(PETER, 'DIALOG')
      const orphan = Uuid.v4()
      await picture(orphan, 4, lost)
      expect(await dbSelectSupportTicketImageOfOwner(orphan, BIBI)).toEqual(jpeg(4))
      await drizzleDb()
        .delete(supportTicketMessagesTable)
        .where(eq(supportTicketMessagesTable.id, lost))
      expect(await dbSelectSupportTicketImageOfOwner(orphan, BIBI)).toBeNull()
      await drizzleDb()
        .delete(supportTicketImagesTable)
        .where(eq(supportTicketImagesTable.imageUuid, orphan))
    })

    it('hands out that of the words of a deleted request, and none of its thread', async () => {
      const setStatus = (status: 'OPEN' | 'DELETED') =>
        drizzleDb()
          .update(supportTicketsTable)
          .set({ status })
          .where(eq(supportTicketsTable.id, ticketId))
      await setStatus('DELETED')
      expect(await dbSelectSupportTicketImageOfOwner(OF_REQUEST, BIBI)).toEqual(jpeg(1))
      expect(await dbSelectSupportTicketImageOfOwner(OF_ANSWER, BIBI)).toBeNull()
      await setStatus('OPEN')
    })
  })

  describe('for a moderator', () => {
    it('hands out every one of a request in the scope, the note among them', async () => {
      const seen = [OF_REQUEST, OF_ANSWER, OF_NOTE].map((uuid) =>
        dbSelectSupportTicketImageInScope(uuid, EVERYTHING, PETER),
      )
      expect(await Promise.all(seen)).toEqual([jpeg(1), jpeg(2), jpeg(3)])
    })

    it('hands out none outside the scope', async () => {
      const seen = [OF_REQUEST, OF_ANSWER, OF_NOTE].map((uuid) =>
        dbSelectSupportTicketImageInScope(uuid, NOTHING, PETER),
      )
      expect(await Promise.all(seen)).toEqual([null, null, null])
    })

    it('hands out of the own request that of the words only', async () => {
      const seen = [OF_REQUEST, OF_ANSWER, OF_NOTE].map((uuid) =>
        dbSelectSupportTicketImageInScope(uuid, EVERYTHING, BIBI),
      )
      expect(await Promise.all(seen)).toEqual([jpeg(1), null, null])
    })
  })
})
