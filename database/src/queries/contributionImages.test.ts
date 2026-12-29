// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { Uuid } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { ContributionStatus } from '../enum/ContributionStatus'
import { ContributionType } from '../enum/ContributionType'
import { contributionImagesTable, contributionMessagesTable, contributionsTable } from '../schemas'
import { dbSelectContributionImage, dbSelectContributionImageOfOwner } from './contributionImages'
import { dbDeleteContributionImage, dbInsertContributionImage } from './contributionImages.typeorm'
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
const OF_CONTRIBUTION = Uuid.parse('51000000-0000-4000-8000-000000000006')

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

// without a message: of the contribution itself
const picture = (imageUuid: Uuid, mark: number, contributionMessageId?: number) =>
  appDB.getDataSource().transaction((manager) =>
    dbInsertContributionImage(
      {
        imageUuid,
        contributionId,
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
  await picture(OF_CONTRIBUTION, 6)
  await picture(OF_REPLY, 1, replyId)
  await picture(OF_ANSWER, 2, answerId)
  await picture(OF_NOTE, 3, noteId)
  await picture(OF_DELETED, 4, await writes(PETER, 'DIALOG', new Date()))
})

afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})

describe('contributionImages query test', () => {
  it('takes one picture for the contribution and one for each message', async () => {
    await expect(picture(NOWHERE, 9)).rejects.toThrow()
    await expect(picture(NOWHERE, 9, answerId)).rejects.toThrow()
    expect(await drizzleDb().select().from(contributionImagesTable)).toHaveLength(5)
  })

  it('takes the picture of the contribution away and leaves those of its thread', async () => {
    const left = (uuid: Uuid) => dbSelectContributionImageOfOwner(uuid, BIBI)
    await appDB
      .getDataSource()
      .transaction((manager) => dbDeleteContributionImage(contributionId, manager))
    expect(await left(OF_CONTRIBUTION)).toBeNull()
    expect(await left(OF_REPLY)).toEqual(jpeg(1))
    await picture(OF_CONTRIBUTION, 6)
  })

  it('is gone with the transaction that files the words', async () => {
    await expect(
      appDB.getDataSource().transaction(async (manager) => {
        await dbInsertContributionImage(
          {
            imageUuid: NOWHERE,
            contributionId,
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
        .from(contributionImagesTable)
        .where(eq(contributionImagesTable.imageUuid, NOWHERE)),
    ).toEqual([])
  })

  it('hands the member that of their contribution, and of every message in its thread', async () => {
    expect(await dbSelectContributionImageOfOwner(OF_CONTRIBUTION, BIBI)).toEqual(jpeg(6))
    expect(await dbSelectContributionImageOfOwner(OF_REPLY, BIBI)).toEqual(jpeg(1))
    expect(await dbSelectContributionImageOfOwner(OF_ANSWER, BIBI)).toEqual(jpeg(2))
  })

  it('hands the member those of a deleted contribution, whose thread their list still shows', async () => {
    const setDeleted = (deletedAt: Date | null) =>
      drizzleDb()
        .update(contributionsTable)
        .set({ deletedAt })
        .where(eq(contributionsTable.id, contributionId))
    await setDeleted(new Date())
    expect(await dbSelectContributionImageOfOwner(OF_ANSWER, BIBI)).toEqual(jpeg(2))
    expect(await dbSelectContributionImageOfOwner(OF_ANSWER, BOB)).toBeNull()
    await setDeleted(null)
  })

  it('hands the member none of a note or a deleted message, and nothing to another member', async () => {
    const seen = [
      dbSelectContributionImageOfOwner(OF_NOTE, BIBI),
      dbSelectContributionImageOfOwner(OF_DELETED, BIBI),
      dbSelectContributionImageOfOwner(NOWHERE, BIBI),
      dbSelectContributionImageOfOwner(OF_CONTRIBUTION, BOB),
      dbSelectContributionImageOfOwner(OF_REPLY, BOB),
      dbSelectContributionImageOfOwner(OF_ANSWER, PETER),
    ]
    expect(await Promise.all(seen)).toEqual([null, null, null, null, null, null])
  })

  it('hands the moderation each with its contribution, the note among them', async () => {
    const seen = [OF_CONTRIBUTION, OF_REPLY, OF_ANSWER, OF_NOTE].map(dbSelectContributionImage)
    expect(await Promise.all(seen)).toEqual([
      { contributionId, image: jpeg(6) },
      { contributionId, image: jpeg(1) },
      { contributionId, image: jpeg(2) },
      { contributionId, image: jpeg(3) },
    ])
    expect(await dbSelectContributionImage(OF_DELETED)).toBeNull()
    expect(await dbSelectContributionImage(NOWHERE)).toBeNull()
  })
})
