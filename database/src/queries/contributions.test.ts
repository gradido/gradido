// AI-GENERATED — not an architecture reference
import { eq } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { GradidoUnit, Order, Uuid } from 'shared'
import { AppDatabase, drizzleDb } from '../AppDatabase'
import { DbContribution } from '../data'
import { ContributionStatus } from '../enum/ContributionStatus'
import { ContributionType } from '../enum/ContributionType'
import {
  contributionCreationGroupsTable,
  contributionImagesTable,
  contributionMessagesTable,
  contributionsTable,
  creationGroupsTable,
  NO_MESSAGE,
  userContactsTable,
  usersTable,
} from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactory } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import {
  dbDeleteContributionCreationGroups,
  dbInsertContributionCreationGroups,
  dbSelectContributionCreationGroups,
} from './contributionCreationGroups'
import { dbInsertContributionMessages } from './contributionMessages'
import {
  ContributionFilter,
  dbCountContributions,
  dbCountUserTypedContributionsByUserId,
  dbFindContributionById,
  dbLockContribution,
  dbSelectContributionAttachments,
  dbSelectContributionsPage,
  dbSelectContributionsPageWithMessages,
  dbSelectContributionsPageWithUser,
  dbSelectContributionsPageWithUserAndMessages,
  dbSelectContributionUserId,
  dbSelectCreationGroupIdsOfContributions,
  dbSelectFirstCreationEntriesByUserId,
  dbUnmarkFirstCreationContributions,
  dbUpdateContribution,
} from './contributions'
import { dbInsertCreationGroup } from './creationGroups'
import {
  dbDeleteAllRowsExceptMigrations,
  dbWaitUntilRowLockAwaited,
} from './informationSchemaTables'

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
    createdAt?: Date
    confirmedAt?: Date
    resubmissionAt?: Date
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
    createdAt: extra.createdAt ?? new Date(),
    contributionDate: new Date(),
    amount: new GradidoUnit(1000000n),
    resubmissionAt: extra.resubmissionAt ?? null,
    confirmedAt: extra.confirmedAt ?? null,
    deletedAt: extra.deletedAt ?? null,
    firstCreation: extra.firstCreation ?? false,
  })
  return result[0].insertId
}

const countOpen = (userId: number) =>
  dbCountContributions({
    userId,
    statuses: [ContributionStatus.PENDING, ContributionStatus.IN_PROGRESS],
  })
const countInProgress = (userId: number) =>
  dbCountContributions({ userId, statuses: [ContributionStatus.IN_PROGRESS] })

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await dbDeleteAllRowsExceptMigrations()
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
    expect(await countOpen(ALICE)).toBe(2)
    // Bob: one PENDING, one IN_PROGRESS, one DENIED -> 2.
    expect(await countOpen(BOB)).toBe(2)
    expect(await countOpen(999)).toBe(0)
  })

  it('counts the contributions of a member that wait for their answer, of no other member', async () => {
    // Bob: one IN_PROGRESS among a PENDING and a DENIED one -> 1. Alice has none in progress.
    expect(await countInProgress(BOB)).toBe(1)
    expect(await countInProgress(ALICE)).toBe(0)
    expect(await countInProgress(999)).toBe(0)
  })

  it('leaves a deleted contribution out of those that wait for an answer', async () => {
    const asked = await insert(BOB, 'Gefragt und dann gelöscht', ContributionType.USER, {
      status: ContributionStatus.IN_PROGRESS,
      deletedAt: new Date(),
    })
    try {
      expect(await countInProgress(BOB)).toBe(1)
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

describe('dbLockContribution', () => {
  const MEMO = 'Beete im Gemeinschaftsgarten gejätet'
  const locked = (id: number) => db.transaction((tx) => dbLockContribution(id, tx))
  let id: number

  beforeEach(async () => {
    id = await insert(203, MEMO, ContributionType.USER)
  })
  afterEach(async () => {
    await db.delete(contributionsTable).where(eq(contributionsTable.userId, 203))
  })

  it('returns the contribution, and null for one that is deleted or was never there', async () => {
    expect(await locked(id)).toMatchObject({ id, memo: MEMO })
    expect(await dbFindContributionById(id)).toMatchObject({ id, memo: MEMO })
    expect(await locked(id + 1)).toBeNull()
    expect(await dbFindContributionById(id + 1)).toBeNull()
    await dbUpdateContribution(id, { deletedAt: new Date() })
    expect(await locked(id)).toBeNull()
    expect(await dbFindContributionById(id)).toBeNull()
  })

  it('waits for the one who holds the row, and returns what that one wrote', async () => {
    const { waiting } = await db.transaction(async (tx) => {
      await dbLockContribution(id, tx)
      const waiting = locked(id)
      await dbWaitUntilRowLockAwaited('contributions')
      await dbUpdateContribution(id, { status: ContributionStatus.CONFIRMED }, tx)
      // wrapped: returned bare it would be awaited in here, before the commit it waits for
      return { waiting }
    })
    expect(await waiting).toMatchObject({ id, status: ContributionStatus.CONFIRMED })
  })
})

describe('the lists of contributions', () => {
  const STRANGER = 204
  const now = new Date()
  const days = (count: number) => new Date(now.getTime() + count * 24 * 60 * 60 * 1000)
  let bibiId: number
  let choir: number
  let garden: number
  let inChoir: number
  let inBoth: number
  let ungrouped: number
  let deleted: number

  // the ids a filter leaves, among the rows of this block, the oldest first
  const found = async (filter: ContributionFilter) => {
    const [rows, count] = await dbSelectContributionsPage(filter, 1, 100, Order.ASC)
    expect(count).toBe(rows.length)
    expect(await dbCountContributions(filter)).toBe(rows.length)
    return rows.map(({ id }) => id).filter((id) => id >= inChoir)
  }

  beforeAll(async () => {
    await createCommunity(false)
    bibiId = (await userFactory(bibiBloxberg)).id
    const group = async (tag: string) => {
      await dbInsertCreationGroup({ tag, name: tag })
      const [{ id }] = await db
        .select({ id: creationGroupsTable.id })
        .from(creationGroupsTable)
        .where(eq(creationGroupsTable.tag, tag))
      return id
    }
    choir = await group('Chor')
    garden = await group('Garten')
    inChoir = await insert(bibiId, 'Lieder geprobt', ContributionType.USER, {
      createdAt: days(-400),
      confirmedAt: days(-1),
      status: ContributionStatus.CONFIRMED,
    })
    inBoth = await insert(STRANGER, 'Beim Gartenfest gesungen', ContributionType.USER, {
      createdAt: days(-300),
      resubmissionAt: days(3),
    })
    ungrouped = await insert(bibiId, '#Chor nur im Text', ContributionType.USER, {
      createdAt: days(-200),
      resubmissionAt: days(-3),
    })
    deleted = await insert(bibiId, 'Zurückgezogen', ContributionType.USER, {
      createdAt: days(-2),
      deletedAt: now,
      status: ContributionStatus.DELETED,
    })
    await dbInsertContributionCreationGroups(inChoir, [choir])
    await dbInsertContributionCreationGroups(inBoth, [garden, choir])
    await dbInsertContributionCreationGroups(deleted, [garden])
  })
  afterAll(async () => {
    await db.delete(contributionMessagesTable)
    await db.delete(contributionCreationGroupsTable)
    await db.delete(creationGroupsTable)
    await db.delete(usersTable)
    await db.delete(userContactsTable)
  })

  it('leaves deleted ones out unless they are asked for', async () => {
    expect(await found({})).toEqual([inChoir, inBoth, ungrouped])
    expect(await found({ withDeleted: true })).toEqual([inChoir, inBoth, ungrouped, deleted])
    expect(await found({ id: deleted })).toEqual([])
    expect(await found({ id: deleted, withDeleted: true })).toEqual([deleted])
  })

  it('narrows to a member, to states and to words of the memo', async () => {
    expect(await found({ userId: bibiId })).toEqual([inChoir, ungrouped])
    expect(await found({ statuses: [ContributionStatus.CONFIRMED] })).toEqual([inChoir])
    expect(await found({ statuses: [] })).toEqual([inChoir, inBoth, ungrouped])
    expect(await found({ memo: 'garten' })).toEqual([inBoth])
  })

  it('finds each word in the memo or at the member, who must not be deleted', async () => {
    expect(await found({ words: ['bloxberg', 'lieder'] })).toEqual([inChoir])
    expect(await found({ words: [bibiBloxberg.email] })).toEqual([inChoir, ungrouped])
    expect(await found({ words: ['bloxberg', 'gartenfest'] })).toEqual([])
    await db.update(usersTable).set({ deletedAt: now }).where(eq(usersTable.id, bibiId))
    try {
      expect(await found({ words: ['bloxberg'] })).toEqual([])
      expect(await found({ words: ['lieder'] })).toEqual([inChoir])
    } finally {
      await db.update(usersTable).set({ deletedAt: null }).where(eq(usersTable.id, bibiId))
    }
  })

  it('narrows to a group, to some, to none and to the handled ones, never by the memo', async () => {
    expect(await found({ group: choir })).toEqual([inChoir, inBoth])
    expect(await found({ group: 'GROUPED' })).toEqual([inChoir, inBoth])
    expect(await found({ group: 'UNGROUPED' })).toEqual([ungrouped])
    const handled = (groupIds: number[], untagged: boolean, off = false) =>
      found({ group: { groupIds, untagged, off } })
    expect(await handled([garden], false)).toEqual([inBoth])
    expect(await handled([garden], true)).toEqual([inBoth, ungrouped])
    expect(await handled([], true)).toEqual([ungrouped])
    expect(await handled([garden], true, true)).toEqual([])
  })

  it('holds a moderator to the groups of their scope', async () => {
    const scoped = (tags: string[], seesUntagged: boolean, seesAllCreationGroups = false) =>
      found({ scope: { tags, seesUntagged, seesAllCreationGroups } })
    expect(await scoped(['GARTEN'], false)).toEqual([inBoth])
    expect(await scoped(['Garten'], true)).toEqual([inBoth, ungrouped])
    expect(await scoped(['gibtesnicht'], false)).toEqual([])
    expect(await scoped(['Garten'], false, true)).toEqual([inChoir, inBoth, ungrouped])
  })

  it('tells a resubmission to come from one that is due', async () => {
    expect(await found({ hideResubmissionsAfter: now })).toEqual([inChoir, ungrouped])
    expect(await found({ onlyResubmissionsAfter: now })).toEqual([inBoth])
  })

  it('keeps one decided lately, however long ago it was filed', async () => {
    expect(await found({ filedOrDecidedSince: days(-30) })).toEqual([inChoir])
    expect(await found({ filedOrDecidedSince: days(-250) })).toEqual([inChoir, ungrouped])
  })

  it('turns the pages in either order, with the member and the address in force', async () => {
    const own = { userId: bibiId, withDeleted: true }
    const page = (currentPage: number) =>
      dbSelectContributionsPageWithUser(own, currentPage, 2, Order.DESC)
    const [first, count] = await page(1)
    expect(first.map(({ id }) => id)).toEqual([deleted, ungrouped])
    expect(count).toBe(3)
    const [[last, ...none]] = await page(2)
    expect(none).toEqual([])
    expect(last).toMatchObject({
      id: inChoir,
      user: { id: bibiId, emailContact: { email: bibiBloxberg.email } },
    })
    const [[ofStranger]] = await dbSelectContributionsPageWithUser({ id: inBoth }, 1, 2, Order.DESC)
    expect(ofStranger).toMatchObject({ id: inBoth, user: null })
  })

  it('brings the messages along, and the page still counts contributions', async () => {
    const message = { userId: bibiId, message: 'Hallo', type: 'DIALOG', createdAt: now }
    const ids = await dbInsertContributionMessages([
      { ...message, contributionId: deleted },
      { ...message, contributionId: deleted, deletedAt: now },
      { ...message, contributionId: deleted },
      { ...message, contributionId: inChoir },
    ])
    const [first, removed, last, ofChoir] = ids
    const own = { userId: bibiId, withDeleted: true }
    const shape = ([rows, count]: [DbContribution[], number]) => [
      rows.map(({ id, messages }) => [id, messages?.map((row) => row.id)]),
      count,
    ]
    await db.update(usersTable).set({ deletedAt: now }).where(eq(usersTable.id, bibiId))
    try {
      const ofMember = await dbSelectContributionsPageWithMessages(own, 1, 2, Order.DESC)
      expect(shape(ofMember)).toEqual([
        [
          [deleted, [first, removed, last]],
          [ungrouped, []],
        ],
        3,
      ])
      expect(ofMember[0][0].messages?.[0].user).toMatchObject({ id: bibiId })
    } finally {
      await db.update(usersTable).set({ deletedAt: null }).where(eq(usersTable.id, bibiId))
    }
    const page = (currentPage: number) =>
      dbSelectContributionsPageWithUserAndMessages(own, currentPage, 2, Order.DESC)
    const ofModeration = await page(1)
    expect(shape(ofModeration)).toEqual([
      [
        [deleted, [first, last]],
        [ungrouped, []],
      ],
      3,
    ])
    expect(ofModeration[0][0]).toMatchObject({
      user: { id: bibiId, emailContact: { email: bibiBloxberg.email } },
    })
    expect(shape(await page(2))).toEqual([[[inChoir, [ofChoir]]], 3])
  })

  it('names the groups that occur, and the groups of each contribution as they were linked', async () => {
    expect(await dbSelectCreationGroupIdsOfContributions({ userId: bibiId })).toEqual([choir])
    const withDeleted = await dbSelectCreationGroupIdsOfContributions({
      userId: bibiId,
      withDeleted: true,
    })
    expect(withDeleted.sort((a, b) => a - b)).toEqual([choir, garden])

    const links = async () =>
      (await dbSelectContributionCreationGroups([inBoth, ungrouped])).map((link) => [
        link.contributionId,
        link.creationGroup.tag,
      ])
    expect(await links()).toEqual([
      [inBoth, 'Garten'],
      [inBoth, 'Chor'],
    ])
    await expect(
      db.transaction(async (tx) => {
        await dbDeleteContributionCreationGroups(inBoth, tx)
        expect(await dbSelectContributionCreationGroups([inBoth], tx)).toEqual([])
        throw new Error('rolled back')
      }),
    ).rejects.toThrow('rolled back')
    expect(await links()).toHaveLength(2)
  })
})
