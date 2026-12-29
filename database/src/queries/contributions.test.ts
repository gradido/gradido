// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { Uuid } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { ContributionStatus } from '../enum/ContributionStatus'
import { ContributionType } from '../enum/ContributionType'
import { contributionImagesTable, contributionsTable, NO_MESSAGE } from '../schemas'
import {
  dbCountContributionsInProgressByUserId,
  dbCountOpenContributionsByUserId,
  dbCountUserTypedContributionsByUserId,
  dbSelectContributionAttachments,
  dbSelectContributionUserId,
  dbSelectFirstCreationEntriesByUserId,
  dbUnmarkFirstCreationContributions,
} from './contributions'

const appDB = AppDatabase.getInstance()
let db: MySql2Database

// Rows are written straight into `contributions`: what is under test is how the two
// queries read the table, and the seeds' creation factory would drag users and
// transactions along for nothing.
const ALICE = 201
const BOB = 202
let ids: number[] = []

const insert = async (
  userId: number,
  memo: string,
  type: ContributionType,
  extra: {
    confirmedAt?: Date
    deletedAt?: Date
    status?: ContributionStatus
    firstCreation?: boolean
  } = {},
): Promise<number> => {
  const result = await db.insert(contributionsTable).values({
    userId,
    memo,
    type,
    status: extra.status ?? ContributionStatus.PENDING,
    createdAt: new Date(),
    contributionDate: new Date(),
    confirmedAt: extra.confirmedAt ?? null,
    deletedAt: extra.deletedAt ?? null,
    firstCreation: extra.firstCreation ?? false,
  })
  return result[0].insertId
}

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await db.delete(contributionsTable)
  // Alice's first creation: three entries, filed in this order; the first one booked, the
  // last one removed by the moderation.
  ids = [
    await insert(ALICE, 'Ich habe meine Kinder versorgt, indem ich ...', ContributionType.USER, {
      confirmedAt: new Date(),
      status: ContributionStatus.CONFIRMED,
      firstCreation: true,
    }),
    await insert(ALICE, 'Ich habe einem alten Menschen geholfen ...', ContributionType.USER, {
      firstCreation: true,
    }),
    await insert(ALICE, 'Ich habe im Verein geholfen ...', ContributionType.USER, {
      deletedAt: new Date(),
      status: ContributionStatus.DELETED,
      firstCreation: true,
    }),
  ]
  // An admin-filed one for Alice and a USER one for Bob: neither may count for Alice, and
  // neither belongs to her first creation.
  await insert(ALICE, 'Startguthaben', ContributionType.ADMIN)
  await insert(BOB, 'Ich habe etwas getan', ContributionType.USER, { firstCreation: true })
  // Two more shapes of "open" for Bob: one in progress, one denied (settled, not open).
  await insert(BOB, 'Ich habe noch etwas getan', ContributionType.ADMIN, {
    status: ContributionStatus.IN_PROGRESS,
  })
  // ADMIN-typed, so the USER-typed count above keeps its one row for Bob.
  await insert(BOB, 'Das wurde abgelehnt', ContributionType.ADMIN, {
    status: ContributionStatus.DENIED,
  })
})
afterAll(async () => {
  await db.delete(contributionsTable)
  await appDB.destroy()
})

describe('contributions query test', () => {
  it('counts the contributions a member filed themselves, deleted ones included', async () => {
    // Three USER rows, one of them deleted; the ADMIN row and Bob's row stay out.
    expect(await dbCountUserTypedContributionsByUserId(ALICE)).toBe(3)
    expect(await dbCountUserTypedContributionsByUserId(BOB)).toBe(1)
    expect(await dbCountUserTypedContributionsByUserId(999)).toBe(0)
  })

  it('counts the open contributions of a member, whoever filed them, deleted ones excluded', async () => {
    // Alice: one confirmed (settled), one PENDING, one deleted, one ADMIN PENDING -> 2.
    expect(await dbCountOpenContributionsByUserId(ALICE)).toBe(2)
    // Bob: one PENDING, one IN_PROGRESS, one DENIED -> 2.
    expect(await dbCountOpenContributionsByUserId(BOB)).toBe(2)
    expect(await dbCountOpenContributionsByUserId(999)).toBe(0)
  })

  it('counts the contributions of a member that wait for their answer, of no other member', async () => {
    // Bob: one IN_PROGRESS among a PENDING and a DENIED one -> 1. Alice has none in progress.
    expect(await dbCountContributionsInProgressByUserId(BOB)).toBe(1)
    expect(await dbCountContributionsInProgressByUserId(ALICE)).toBe(0)
    expect(await dbCountContributionsInProgressByUserId(999)).toBe(0)
  })

  it('leaves a deleted contribution out of those that wait for an answer', async () => {
    const asked = await insert(BOB, 'Gefragt und dann gelöscht', ContributionType.USER, {
      status: ContributionStatus.IN_PROGRESS,
      deletedAt: new Date(),
    })
    try {
      expect(await dbCountContributionsInProgressByUserId(BOB)).toBe(1)
    } finally {
      await db.delete(contributionsTable).where(eq(contributionsTable.id, asked))
    }
  })

  it('returns the entries of a first creation in the order they were filed, with tick and deletion visible', async () => {
    const [first, second, third] = ids
    const entries = await dbSelectFirstCreationEntriesByUserId(ALICE)
    expect(entries.map((entry) => entry.id)).toEqual([first, second, third])
    expect(entries[0]).toMatchObject({
      memo: 'Ich habe meine Kinder versorgt, indem ich ...',
      status: ContributionStatus.CONFIRMED,
    })
    expect(entries[0].confirmedAt).toBeInstanceOf(Date)
    expect(entries[1].confirmedAt).toBeNull()
    expect(entries[2].deletedAt).toBeInstanceOf(Date)
  })

  it('answers an empty list for a member without a first creation', async () => {
    expect(await dbSelectFirstCreationEntriesByUserId(999)).toEqual([])
  })

  it('takes the mark off one member and leaves the other one marked', async () => {
    await dbUnmarkFirstCreationContributions(ALICE)
    expect(await dbSelectFirstCreationEntriesByUserId(ALICE)).toEqual([])
    expect(await dbSelectFirstCreationEntriesByUserId(BOB)).toHaveLength(1)
    // The rows are still there, unmarked: nothing but the window forgot them.
    expect(await dbCountUserTypedContributionsByUserId(ALICE)).toBe(3)
  })

  it('names what is attached: a row for each picture, one without where there is none', async () => {
    const [withPictures, deleted, without] = [ids[0], ids[2], ids[1]]
    const fileLink = 'https://www.swisstransfer.com/d/0c7b6c1e-5b0a-4d53-9d0e-2f1f5e4b3a21'
    await db
      .update(contributionsTable)
      .set({ fileLink })
      .where(eq(contributionsTable.id, withPictures))
    const own = { imageUuid: Uuid.v4(), width: 400, height: 300 }
    const ofMessage = { imageUuid: Uuid.v4(), width: 300, height: 400 }
    const file = (contributionId: number, info: typeof own, contributionMessageId?: number) =>
      db.insert(contributionImagesTable).values({
        ...info,
        contributionId,
        contributionMessageId,
        image: Buffer.from('a picture'),
        mimeType: 'image/jpeg',
      })
    await file(withPictures, own)
    await file(withPictures, ofMessage, 77)
    try {
      const rows = await dbSelectContributionAttachments([withPictures, deleted, 424242], [77, 78])
      expect(rows).toHaveLength(3)
      expect(rows).toEqual(
        expect.arrayContaining([
          {
            contributionId: withPictures,
            fileLink,
            contributionMessageId: NO_MESSAGE,
            image: own,
          },
          { contributionId: withPictures, fileLink, contributionMessageId: 77, image: ofMessage },
          { contributionId: deleted, fileLink: null, contributionMessageId: null, image: null },
        ]),
      )
      // of a message not asked for, as a note the list leaves out, nothing is named
      expect(await dbSelectContributionAttachments([withPictures, without], [78])).toEqual([
        { contributionId: withPictures, fileLink, contributionMessageId: NO_MESSAGE, image: own },
        { contributionId: without, fileLink: null, contributionMessageId: null, image: null },
      ])
      expect(await dbSelectContributionAttachments([], [])).toEqual([])
    } finally {
      await db.delete(contributionImagesTable)
    }
  })

  it('names the owner of a contribution, and nobody for an id that does not exist', async () => {
    expect(await dbSelectContributionUserId(ids[0])).toBe(ALICE)
    expect(await dbSelectContributionUserId(424242)).toBeNull()
  })

  // ⚠️ A deleted contribution still has its owner. The thread of one a member removed was
  // readable to them before the guard, and it stays that way -- what the guard decides is
  // whose it is, not whether it still stands.
  it('names the owner of a deleted contribution too', async () => {
    expect(await dbSelectContributionUserId(ids[2])).toBe(ALICE)
  })
})
