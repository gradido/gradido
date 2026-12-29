// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { Uuid } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { ContributionStatus } from '../enum/ContributionStatus'
import { ContributionType } from '../enum/ContributionType'
import {
  contributionMessageImagesTable,
  contributionMessagesTable,
  contributionsTable,
} from '../schemas'
import {
  dbSelectContributionMessageImage,
  dbSelectContributionMessageImageInfos,
  dbSelectContributionMessageImageOfOwner,
} from './contributionMessageImages'
import { dbInsertContributionMessageImage } from './contributionMessageImages.typeorm'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'

const appDB = AppDatabase.getInstance()

// No foreign keys: a number is all a member needs here.
const BIBI = 7101
const BOB = 7102
const PETER = 7103

const OF_REPLY = Uuid.parse('51000000-0000-4000-8000-000000000001')
const OF_ANSWER = Uuid.parse('51000000-0000-4000-8000-000000000002')
const OF_NOTE = Uuid.parse('51000000-0000-4000-8000-000000000003')
const OF_DELETED = Uuid.parse('51000000-0000-4000-8000-000000000004')
const NOWHERE = Uuid.parse('51000000-0000-4000-8000-000000000005')

// The last byte tells the pictures apart, so that a query that hands back another cannot pass.
const jpeg = (mark: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, mark, 0xff, 0xd9])

let contributionId: number
let replyId: number
let answerId: number
let noteId: number

const writes = async (
  userId: number,
  type: 'DIALOG' | 'MODERATOR',
  deletedAt: Date | null = null,
): Promise<number> => {
  const [{ insertId }] = await drizzleDb()
    .insert(contributionMessagesTable)
    .values({
      contributionId,
      userId,
      message: type,
      type,
      isModerator: userId === PETER,
      deletedAt,
    })
  return insertId
}

const picture = (imageUuid: Uuid, mark: number, contributionMessageId: number) =>
  appDB.getDataSource().transaction((manager) =>
    dbInsertContributionMessageImage(
      {
        imageUuid,
        contributionMessageId,
        width: 400 + mark,
        height: 300,
        image: jpeg(mark),
        mimeType: 'image/jpeg',
      },
      manager,
    ),
  )

beforeAll(async () => {
  await appDB.init()
  await dbDeleteAllRowsExceptMigrations()
  const [{ insertId }] = await drizzleDb().insert(contributionsTable).values({
    userId: BIBI,
    memo: 'Beete gejätet',
    type: ContributionType.USER,
    status: ContributionStatus.PENDING,
    createdAt: new Date(),
    contributionDate: new Date(),
  })
  contributionId = insertId
  replyId = await writes(BIBI, 'DIALOG')
  answerId = await writes(PETER, 'DIALOG')
  noteId = await writes(PETER, 'MODERATOR')
  await picture(OF_REPLY, 1, replyId)
  await picture(OF_ANSWER, 2, answerId)
  await picture(OF_NOTE, 3, noteId)
  await picture(OF_DELETED, 4, await writes(PETER, 'DIALOG', new Date()))
})

afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})

describe('contributionMessageImages query test', () => {
  it('names the pictures of the messages asked for, by what to fetch them and their size', async () => {
    const infos = await dbSelectContributionMessageImageInfos([replyId, noteId, noteId + 1000])
    expect(infos.sort((a, b) => a.contributionMessageId - b.contributionMessageId)).toEqual([
      { contributionMessageId: replyId, imageUuid: OF_REPLY, width: 401, height: 300 },
      { contributionMessageId: noteId, imageUuid: OF_NOTE, width: 403, height: 300 },
    ])
    expect(await dbSelectContributionMessageImageInfos([])).toEqual([])
  })

  it('takes one picture a message', async () => {
    await expect(picture(NOWHERE, 9, answerId)).rejects.toThrow()
    expect(await drizzleDb().select().from(contributionMessageImagesTable)).toHaveLength(4)
  })

  it('is gone with the transaction that files the words', async () => {
    await expect(
      appDB.getDataSource().transaction(async (manager) => {
        await dbInsertContributionMessageImage(
          {
            imageUuid: NOWHERE,
            contributionMessageId: noteId + 1000,
            width: 1,
            height: 1,
            image: jpeg(9),
            mimeType: 'image/jpeg',
          },
          manager,
        )
        throw new Error('the words were not filed')
      }),
    ).rejects.toThrow('the words were not filed')
    expect(
      await drizzleDb()
        .select()
        .from(contributionMessageImagesTable)
        .where(eq(contributionMessageImagesTable.imageUuid, NOWHERE)),
    ).toEqual([])
  })

  it('hands the member that of every message in their thread', async () => {
    expect(await dbSelectContributionMessageImageOfOwner(OF_REPLY, BIBI)).toEqual(jpeg(1))
    expect(await dbSelectContributionMessageImageOfOwner(OF_ANSWER, BIBI)).toEqual(jpeg(2))
  })

  it('hands the member those of a deleted contribution, whose thread their list still shows', async () => {
    const setDeleted = (deletedAt: Date | null) =>
      drizzleDb()
        .update(contributionsTable)
        .set({ deletedAt })
        .where(eq(contributionsTable.id, contributionId))
    await setDeleted(new Date())
    expect(await dbSelectContributionMessageImageOfOwner(OF_ANSWER, BIBI)).toEqual(jpeg(2))
    expect(await dbSelectContributionMessageImageOfOwner(OF_ANSWER, BOB)).toBeNull()
    await setDeleted(null)
  })

  it('hands the member none of a note or a deleted message, and nothing to another member', async () => {
    const seen = [
      dbSelectContributionMessageImageOfOwner(OF_NOTE, BIBI),
      dbSelectContributionMessageImageOfOwner(OF_DELETED, BIBI),
      dbSelectContributionMessageImageOfOwner(NOWHERE, BIBI),
      dbSelectContributionMessageImageOfOwner(OF_REPLY, BOB),
      dbSelectContributionMessageImageOfOwner(OF_ANSWER, PETER),
    ]
    expect(await Promise.all(seen)).toEqual([null, null, null, null, null])
  })

  it('hands the moderation each with its contribution, the note among them', async () => {
    const seen = [OF_REPLY, OF_ANSWER, OF_NOTE].map(dbSelectContributionMessageImage)
    expect(await Promise.all(seen)).toEqual([
      { contributionId, image: jpeg(1) },
      { contributionId, image: jpeg(2) },
      { contributionId, image: jpeg(3) },
    ])
    expect(await dbSelectContributionMessageImage(OF_DELETED)).toBeNull()
    expect(await dbSelectContributionMessageImage(NOWHERE)).toBeNull()
  })
})
