// AI-GENERATED — not an architecture reference
import { eq, inArray } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { AppDatabase, DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { DbUser } from '../data'
import { creationGroupsTable, SupportTicketStatus, supportTicketsTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactoryDrizzle } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { peterLustig } from '../seeds/users/peter-lustig'
import { stephenHawking } from '../seeds/users/stephen-hawking'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import {
  dbCountOpenSupportTicketsInScope,
  dbCountSupportTicketsOfUserSince,
  dbCountUnfinishedSupportTicketsOfUser,
  dbInsertSupportTicket,
  dbReassignSupportTicketOfModerator,
  dbSelectSupportTicketGroupInScope,
  dbSelectSupportTicketOwnerInScope,
  dbSelectSupportTicketsInScope,
  dbSelectSupportTicketsOfUser,
  dbSelectVisibleMatchingOwner,
  dbUpdateSupportTicketMatchingVisible,
  dbUpdateSupportTicketOfModerator,
  dbUpdateSupportTicketOfOwner,
  SupportTicketFilter,
  SupportTicketResubmission,
  SupportTicketScope,
} from './supportTickets'

const appDB = AppDatabase.getInstance()
let db: MySql2Database
let bibi: DbUser
let peter: DbUser
let gardenId: number

const DAY_BEFORE = new Date('2026-11-13T08:00:00.000Z')
const MORNING = new Date('2026-11-14T08:00:00.000Z')
const NOON = new Date('2026-11-14T12:00:00.000Z')
// a resubmission still to come at NOON
const LATER = new Date('2026-11-20T09:00:00.000Z')
const ALL: SupportTicketStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED']
// no search and any group: the list as it was before K4
const ANY: SupportTicketFilter = { words: [], group: null, hideResubmissionsAfter: null }

const inTransaction = <T>(work: (tx: DrizzleTransaction) => Promise<T>): Promise<T> =>
  drizzleDb().transaction(work)

const file = (
  userId: number,
  text: string,
  createdAt: Date,
  creationGroupId: number | null = null,
) => inTransaction((tx) => dbInsertSupportTicket({ userId, creationGroupId, text, createdAt }, tx))

const rowOf = async (id: number) =>
  (await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, id)))[0]

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await dbDeleteAllRowsExceptMigrations()
  await createCommunity(false)
  bibi = await userFactoryDrizzle(bibiBloxberg)
  peter = await userFactoryDrizzle(peterLustig)
  const [garden] = await db
    .insert(creationGroupsTable)
    .values({ tag: 'garden', tagKey: 'garden', name: 'Garten' })
  gardenId = garden.insertId
})
afterAll(async () => {
  await dbDeleteAllRowsExceptMigrations()
  await appDB.destroy()
})
afterEach(async () => {
  await db.delete(supportTicketsTable)
})

describe('supportTickets query test', () => {
  it("counts the member's own requests with a question back, and those not closed (K5)", async () => {
    await file(bibi.id, 'Offen', MORNING)
    const asked = await file(bibi.id, 'Mit Rückfrage', MORNING, gardenId)
    const askedToo = await file(bibi.id, 'Noch eine Rückfrage', MORNING)
    const closed = await file(bibi.id, 'Geschlossen', MORNING)
    const deleted = await file(bibi.id, 'Gelöscht', MORNING)
    await file(peter.id, 'Die Anfrage eines anderen', MORNING)
    const peters = await file(peter.id, 'Seine Rückfrage', MORNING)
    await db
      .update(supportTicketsTable)
      .set({ status: 'IN_PROGRESS' })
      .where(inArray(supportTicketsTable.id, [asked, askedToo, peters]))
    await db
      .update(supportTicketsTable)
      .set({ status: 'CLOSED' })
      .where(eq(supportTicketsTable.id, closed))
    await db
      .update(supportTicketsTable)
      .set({ status: 'DELETED' })
      .where(eq(supportTicketsTable.id, deleted))

    expect(await dbCountUnfinishedSupportTicketsOfUser(bibi.id)).toEqual({
      inProgress: 2,
      unfinished: 3,
    })
    expect(await dbCountUnfinishedSupportTicketsOfUser(peter.id)).toEqual({
      inProgress: 1,
      unfinished: 2,
    })
  })

  it('counts nothing for a member without a request, nor for one with only closed ones', async () => {
    const closed = await file(bibi.id, 'Geschlossen', MORNING)
    await db
      .update(supportTicketsTable)
      .set({ status: 'CLOSED' })
      .where(eq(supportTicketsTable.id, closed))
    expect(await dbCountUnfinishedSupportTicketsOfUser(bibi.id)).toEqual({
      inProgress: 0,
      unfinished: 0,
    })
    expect(await dbCountUnfinishedSupportTicketsOfUser(peter.id)).toEqual({
      inProgress: 0,
      unfinished: 0,
    })
  })

  it('files a request as an open one and answers its number', async () => {
    const id = await file(bibi.id, 'Wie schöpfe ich?', MORNING, gardenId)
    expect(await rowOf(id)).toMatchObject({
      id,
      userId: bibi.id,
      creationGroupId: gardenId,
      text: 'Wie schöpfe ich?',
      status: 'OPEN',
      createdAt: MORNING,
      closedAt: null,
      closedBy: null,
      deletedAt: null,
    })
  })

  describe('counting what a member filed', () => {
    it('counts the member own requests since the moment, the moment itself included', async () => {
      await file(bibi.id, 'the day before', DAY_BEFORE)
      await file(bibi.id, 'in the morning', MORNING)
      await file(bibi.id, 'at noon', NOON)
      await file(peter.id, 'somebody else', NOON)
      expect(
        await inTransaction((tx) => dbCountSupportTicketsOfUserSince(bibi.id, MORNING, tx)),
      ).toBe(2)
    })

    it('counts a deleted request as well: it was filed all the same', async () => {
      const id = await file(bibi.id, 'deleted later', NOON)
      await db
        .update(supportTicketsTable)
        .set({ status: 'DELETED' })
        .where(eq(supportTicketsTable.id, id))
      expect(
        await inTransaction((tx) => dbCountSupportTicketsOfUserSince(bibi.id, MORNING, tx)),
      ).toBe(1)
    })
  })

  describe('the member own list', () => {
    it('lists the member own requests, the newest first, with the group by tag and name', async () => {
      const first = await file(bibi.id, 'first', MORNING, gardenId)
      const second = await file(bibi.id, 'second', NOON)
      await file(peter.id, 'not bibi', NOON)
      expect(await dbSelectSupportTicketsOfUser(bibi.id, 0, 25)).toEqual({
        count: 2,
        tickets: [
          {
            id: second,
            text: 'second',
            status: 'OPEN',
            createdAt: NOON,
            creationGroupTag: null,
            creationGroupName: null,
            matchingVisible: false,
            image: null,
          },
          {
            id: first,
            text: 'first',
            status: 'OPEN',
            createdAt: MORNING,
            creationGroupTag: 'garden',
            creationGroupName: 'Garten',
            matchingVisible: false,
            image: null,
          },
        ],
      })
    })

    it('answers a page and the count of all', async () => {
      const ids: number[] = []
      for (const text of ['a', 'b', 'c']) {
        ids.push(await file(bibi.id, text, NOON))
      }
      const page = await dbSelectSupportTicketsOfUser(bibi.id, 1, 1)
      expect(page.count).toBe(3)
      expect(page.tickets.map((ticket) => ticket.id)).toEqual([ids[1]])
    })
  })

  describe('setting the state of an own request', () => {
    it('sets it where the request is the member own and stands in one of the states', async () => {
      const id = await file(bibi.id, 'done', MORNING)
      const written = await inTransaction((tx) =>
        dbUpdateSupportTicketOfOwner(
          { id, userId: bibi.id, statusIn: ['OPEN', 'IN_PROGRESS'] },
          { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id, resubmissionAt: null },
          tx,
        ),
      )
      expect(written).toBe(true)
      expect(await rowOf(id)).toMatchObject({ status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
    })

    it('answers true where nothing changes: an open request written into stays open', async () => {
      const id = await file(bibi.id, 'still open', MORNING)
      const written = await inTransaction((tx) =>
        dbUpdateSupportTicketOfOwner(
          { id, userId: bibi.id, statusIn: ['OPEN', 'IN_PROGRESS', 'CLOSED'] },
          { status: 'OPEN', closedAt: null, closedBy: null, resubmissionAt: null },
          tx,
        ),
      )
      expect(written).toBe(true)
    })

    it('writes nothing on the request of another member, and answers as for a missing one', async () => {
      const id = await file(bibi.id, 'bibi', MORNING)
      const byPeter = await inTransaction((tx) =>
        dbUpdateSupportTicketOfOwner(
          { id, userId: peter.id, statusIn: ALL },
          { status: 'CLOSED', closedAt: NOON, closedBy: peter.id, resubmissionAt: null },
          tx,
        ),
      )
      const missing = await inTransaction((tx) =>
        dbUpdateSupportTicketOfOwner(
          { id: id + 1000, userId: bibi.id, statusIn: ALL },
          { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id, resubmissionAt: null },
          tx,
        ),
      )
      expect(byPeter).toBe(false)
      expect(missing).toBe(false)
      expect(await rowOf(id)).toMatchObject({ status: 'OPEN', closedAt: null, closedBy: null })
    })

    it('writes nothing where the request stands in another state', async () => {
      const id = await file(bibi.id, 'deleted', MORNING)
      await db
        .update(supportTicketsTable)
        .set({ status: 'DELETED' })
        .where(eq(supportTicketsTable.id, id))
      const written = await inTransaction((tx) =>
        dbUpdateSupportTicketOfOwner(
          { id, userId: bibi.id, statusIn: ['OPEN', 'IN_PROGRESS', 'CLOSED'] },
          { status: 'OPEN', closedAt: null, closedBy: null, resubmissionAt: null },
          tx,
        ),
      )
      expect(written).toBe(false)
      expect((await rowOf(id)).status).toBe('DELETED')
    })
  })
})

// The moderation's side (K2): a moderator reaches the requests their scope covers -- in the list,
// in its count and in the check of a single request, through the one condition.
describe('supportTickets query test, the moderation side', () => {
  let choirId: number
  const EVERYTHING: SupportTicketScope = {
    tags: [],
    seesAllCreationGroups: true,
    seesUntagged: true,
  }
  const scope = (tags: string[], seesUntagged: boolean): SupportTicketScope => ({
    tags,
    seesAllCreationGroups: false,
    seesUntagged,
  })
  // the ids of the first page, and the count of all, which has to agree with them here
  const reached = async (where: SupportTicketScope, statuses: SupportTicketStatus[] = ALL) => {
    const { count, tickets } = await dbSelectSupportTicketsInScope(statuses, where, ANY, 0, 25)
    expect(count).toBe(tickets.length)
    return tickets.map((ticket) => ticket.id)
  }
  const setState = (id: number, set: Partial<typeof supportTicketsTable.$inferInsert>) =>
    db.update(supportTicketsTable).set(set).where(eq(supportTicketsTable.id, id))

  beforeAll(async () => {
    const [choir] = await db
      .insert(creationGroupsTable)
      .values({ tag: 'choir', tagKey: 'choir', name: 'Chor' })
    choirId = choir.insertId
  })

  describe('the scope', () => {
    let inGarden: number
    let inChoir: number
    let ungrouped: number
    beforeEach(async () => {
      inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      ungrouped = await file(bibi.id, 'no group', MORNING)
    })

    it('reaches every request where the moderator sees all of them', async () => {
      expect(await reached(EVERYTHING)).toEqual([ungrouped, inChoir, inGarden])
    })

    it('reaches the requests of the groups of the scope and no other', async () => {
      expect(await reached(scope(['garden'], false))).toEqual([inGarden])
      expect(await reached(scope(['garden', 'choir'], false))).toEqual([inChoir, inGarden])
    })

    it('reaches the requests of no group where the scope says "untagged"', async () => {
      expect(await reached(scope([], true))).toEqual([ungrouped])
    })

    it('reaches both where the scope names a group and "untagged"', async () => {
      expect(await reached(scope(['choir'], true))).toEqual([ungrouped, inChoir])
    })

    it('reaches nothing where the scope names no group and not "untagged"', async () => {
      expect(await reached(scope([], false))).toEqual([])
    })

    it('reaches nothing of a tag that names no group', async () => {
      expect(await reached(scope(['nobody-moderates-this'], false))).toEqual([])
    })
  })

  describe('the list', () => {
    it('lists the requests in these states, the newest first, with group and closing', async () => {
      const open = await file(bibi.id, 'open', MORNING, gardenId)
      const asked = await file(bibi.id, 'a question back', MORNING)
      await setState(asked, { status: 'IN_PROGRESS' })
      const closed = await file(peter.id, 'closed', NOON)
      await setState(closed, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      const deleted = await file(bibi.id, 'deleted', NOON)
      await setState(deleted, { status: 'DELETED', deletedAt: NOON, deletedBy: peter.id })

      expect(
        await dbSelectSupportTicketsInScope(['OPEN', 'IN_PROGRESS'], EVERYTHING, ANY, 0, 25),
      ).toEqual({
        count: 2,
        tickets: [
          {
            id: asked,
            userId: bibi.id,
            userEmail: 'bibi@bloxberg.de',
            text: 'a question back',
            status: 'IN_PROGRESS',
            createdAt: MORNING,
            creationGroupTag: null,
            creationGroupName: null,
            closedAt: null,
            closedBy: null,
            deletedAt: null,
            deletedBy: null,
            resubmissionAt: null,
            matchingVisible: false,
            image: null,
          },
          expect.objectContaining({
            id: open,
            status: 'OPEN',
            creationGroupTag: 'garden',
            creationGroupName: 'Garten',
          }),
        ],
      })
      expect(await dbSelectSupportTicketsInScope(['CLOSED'], EVERYTHING, ANY, 0, 25)).toEqual({
        count: 1,
        tickets: [
          expect.objectContaining({
            id: closed,
            userId: peter.id,
            closedAt: NOON,
            closedBy: bibi.id,
          }),
        ],
      })
      expect(await dbSelectSupportTicketsInScope(['DELETED'], EVERYTHING, ANY, 0, 25)).toEqual({
        count: 1,
        tickets: [expect.objectContaining({ id: deleted, deletedAt: NOON, deletedBy: peter.id })],
      })
      expect(await reached(EVERYTHING)).toEqual([deleted, closed, asked, open])
    })

    it('answers a page and the count of all the scope reaches', async () => {
      const ids: number[] = []
      for (const text of ['a', 'b', 'c']) {
        ids.push(await file(bibi.id, text, NOON, gardenId))
      }
      await file(bibi.id, 'outside the scope', NOON, choirId)
      const page = await dbSelectSupportTicketsInScope(ALL, scope(['garden'], false), ANY, 1, 1)
      expect(page.count).toBe(3)
      expect(page.tickets.map((ticket) => ticket.id)).toEqual([ids[1]])
    })
  })

  // K4: the search and the group filter, beside the scope and never in its place
  describe('the filter', () => {
    let stephen: DbUser
    // the ids the filter leaves of the first page, and the count of all, which has to agree
    const found = async (filter: Partial<SupportTicketFilter>, within = EVERYTHING) => {
      const { count, tickets } = await dbSelectSupportTicketsInScope(
        ALL,
        within,
        { ...ANY, ...filter },
        0,
        25,
      )
      expect(count).toBe(tickets.length)
      return tickets.map((ticket) => ticket.id)
    }

    beforeAll(async () => {
      // an account deleted since: the server names it nowhere
      stephen = await userFactoryDrizzle(stephenHawking)
    })

    it('finds a request by its words, its member and its number, each word somewhere in it', async () => {
      const bibis = await file(bibi.id, 'Mein Hochbeet ist leer', MORNING, gardenId)
      const peters = await file(peter.id, 'Das Passwort fehlt', NOON)
      expect(await found({ words: ['hochbeet'] })).toEqual([bibis])
      expect(await found({ words: ['Bibi'] })).toEqual([bibis])
      expect(await found({ words: ['Lustig'] })).toEqual([peters])
      // the username, and the address
      expect(await found({ words: ['BBB'] })).toEqual([bibis])
      expect(await found({ words: ['lustig.de'] })).toEqual([peters])
      // in any order, one in the member and one in the words
      expect(await found({ words: ['leer', 'Bloxberg'] })).toEqual([bibis])
      expect(await found({ words: ['Bloxberg', 'Passwort'] })).toEqual([])
      expect(await found({ words: [String(peters)] })).toEqual([peters])
      expect(await found({ words: ['nobody-wrote-this'] })).toEqual([])
    })

    it('finds the request of a deleted account by its words, not by the member', async () => {
      const id = await file(stephen.id, 'Ein schwarzes Loch', MORNING)
      expect(await found({ words: ['Loch'] })).toEqual([id])
      expect(await found({ words: ['Hawking'] })).toEqual([])
      expect(await found({ words: ['StephenH'] })).toEqual([])
    })

    it('narrows to some group, to none, and to one group', async () => {
      const inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      expect(await found({ group: null })).toEqual([ungrouped, inChoir, inGarden])
      expect(await found({ group: 'GROUPED' })).toEqual([inChoir, inGarden])
      expect(await found({ group: 'UNGROUPED' })).toEqual([ungrouped])
      expect(await found({ group: { groupIds: [gardenId], untagged: false, off: false } })).toEqual(
        [inGarden],
      )
      // and together with words
      expect(await found({ group: 'GROUPED', words: ['choir'] })).toEqual([inChoir])
    })

    it('narrows to the handled groups, to no group where it is ticked, or to both (MG2)', async () => {
      const inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      const handled = (groupIds: number[], untagged: boolean, off = false) => ({
        group: { groupIds, untagged, off },
      })
      expect(await found(handled([gardenId], false))).toEqual([inGarden])
      expect(await found(handled([gardenId, choirId], false))).toEqual([inChoir, inGarden])
      expect(await found(handled([], true))).toEqual([ungrouped])
      expect(await found(handled([choirId], true))).toEqual([ungrouped, inChoir])
      // the choice of nothing narrows nothing: nothing ticked means everything
      expect(await found(handled([], false))).toEqual([ungrouped, inChoir, inGarden])
      // off (MG5) finds nothing, whatever is ticked behind it
      expect(await found(handled([gardenId, choirId], true, true))).toEqual([])
      expect(await found(handled([], false, true))).toEqual([])
      // and never beyond the scope: the choice narrows what the scope reaches, it widens nothing
      expect(await found(handled([choirId], false), scope(['garden'], false))).toEqual([])
      expect(await found(handled([gardenId, choirId], true), scope(['garden'], false))).toEqual([
        inGarden,
      ])
      expect(await found(handled([choirId], true), scope(['garden'], true))).toEqual([ungrouped])
    })

    it('finds nothing outside the scope, in any branch of it, with any filter', async () => {
      const inGarden = await file(bibi.id, 'Hochbeet', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'Hochbeet', MORNING, choirId)
      const ungrouped = await file(bibi.id, 'Hochbeet', MORNING)
      const filters: Partial<SupportTicketFilter>[] = [
        {},
        { words: ['Hochbeet'] },
        { words: ['Bibi'] },
        { group: 'GROUPED' },
        { group: 'UNGROUPED' },
        { group: { groupIds: [gardenId], untagged: false, off: false } },
        { group: { groupIds: [choirId], untagged: false, off: false } },
        { group: { groupIds: [choirId], untagged: true, off: false } },
        { group: { groupIds: [gardenId, choirId], untagged: false } },
      ]
      const scopes: [SupportTicketScope, number[]][] = [
        [EVERYTHING, [inGarden, inChoir, ungrouped]],
        [scope(['garden'], false), [inGarden]],
        [scope([], true), [ungrouped]],
        [scope(['garden'], true), [inGarden, ungrouped]],
        [scope([], false), []],
      ]
      for (const [within, reaches] of scopes) {
        for (const filter of filters) {
          const outside = (await found(filter, within)).filter((id) => !reaches.includes(id))
          expect([within, filter, outside]).toEqual([within, filter, []])
        }
        // and what the scope reaches, a search that names it finds, the newest first
        expect(await found({ words: ['Hochbeet'] }, within)).toEqual([...reaches].reverse())
      }
    })
  })

  // K4: "Wiedervorlage verbergen", and what the count leaves out
  describe('the resubmission', () => {
    it('hides what waits for a resubmission after the moment, and shows what is due', async () => {
      const waiting = await file(bibi.id, 'waits', MORNING)
      await setState(waiting, { resubmissionAt: LATER })
      const due = await file(bibi.id, 'due', MORNING)
      await setState(due, { resubmissionAt: MORNING })
      const plain = await file(bibi.id, 'plain', MORNING)
      const listed = (hideResubmissionsAfter: Date | null) =>
        dbSelectSupportTicketsInScope(ALL, EVERYTHING, { ...ANY, hideResubmissionsAfter }, 0, 25)

      const hidden = await listed(NOON)
      expect(hidden.tickets.map((ticket) => ticket.id)).toEqual([plain, due])
      expect(hidden.count).toBe(2)
      const shown = await listed(null)
      expect(shown.tickets.map((ticket) => [ticket.id, ticket.resubmissionAt])).toEqual([
        [plain, null],
        [due, MORNING],
        [waiting, LATER],
      ])
      expect(shown.count).toBe(3)
      // a moment after it, the waiting one is due as well
      expect((await listed(new Date(LATER.getTime() + 1))).count).toBe(3)
    })

    it('lists only what waits for a resubmission after the moment, nothing due', async () => {
      const waiting = await file(bibi.id, 'waits', MORNING)
      await setState(waiting, { resubmissionAt: LATER })
      const due = await file(bibi.id, 'due', MORNING)
      await setState(due, { resubmissionAt: MORNING })
      await file(bibi.id, 'plain', MORNING)
      const only = (onlyResubmissionsAfter: Date) =>
        dbSelectSupportTicketsInScope(ALL, EVERYTHING, { ...ANY, onlyResubmissionsAfter }, 0, 25)

      const listed = await only(NOON)
      expect(listed.tickets.map((ticket) => ticket.id)).toEqual([waiting])
      expect(listed.count).toBe(1)
      // a moment after it, the waiting one is due as well
      expect((await only(new Date(LATER.getTime() + 1))).count).toBe(0)
    })

    it('counts what waits apart from the two halves, in each branch of the scope', async () => {
      const inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      await setState(inGarden, { resubmissionAt: LATER })
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      await setState(inChoir, { status: 'IN_PROGRESS', resubmissionAt: LATER })
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      await setState(ungrouped, { resubmissionAt: MORNING })

      expect(await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON)).toEqual({
        forModeration: 1,
        forMember: 0,
        onResubmission: 2,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      expect(await dbCountOpenSupportTicketsInScope(scope(['garden'], false), NOON)).toEqual({
        forModeration: 0,
        forMember: 0,
        onResubmission: 1,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      expect(await dbCountOpenSupportTicketsInScope(scope([], true), NOON)).toEqual({
        forModeration: 1,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      // once due, they count again
      expect(
        await dbCountOpenSupportTicketsInScope(EVERYTHING, new Date(LATER.getTime() + 1)),
      ).toEqual({
        forModeration: 2,
        forMember: 1,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
    })
  })

  // K4: handing a request on to another group, or to none
  describe('handing on', () => {
    const OPEN_TAB: SupportTicketStatus[] = ['OPEN', 'IN_PROGRESS']
    const where = (id: number, within = EVERYTHING) => ({
      id,
      statusIn: OPEN_TAB,
      scope: within,
      moderatorId: peter.id,
    })
    const handOn = (id: number, from: number | null, to: number | null, within = EVERYTHING) =>
      inTransaction((tx) => dbReassignSupportTicketOfModerator(where(id, within), from, to, tx))

    it('reads the member, the state and the group of a request where the scope reaches it', async () => {
      const inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      await setState(ungrouped, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      expect(await dbSelectSupportTicketGroupInScope(inGarden, scope(['garden'], false))).toEqual({
        userId: bibi.id,
        status: 'OPEN',
        creationGroupId: gardenId,
        creationGroupTag: 'garden',
        creationGroupName: 'Garten',
      })
      expect(await dbSelectSupportTicketGroupInScope(ungrouped, scope([], true))).toEqual({
        userId: bibi.id,
        status: 'CLOSED',
        creationGroupId: null,
        creationGroupTag: null,
        creationGroupName: null,
      })
      expect(await dbSelectSupportTicketGroupInScope(inGarden, scope([], true))).toBeNull()
      expect(await dbSelectSupportTicketGroupInScope(inGarden + 1000, EVERYTHING)).toBeNull()
    })

    it('moves a request into a group, out of one into none, and leaves its state', async () => {
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      await setState(ungrouped, { status: 'IN_PROGRESS', resubmissionAt: LATER })
      expect(await handOn(ungrouped, null, gardenId)).toBe(true)
      expect(await rowOf(ungrouped)).toMatchObject({
        creationGroupId: gardenId,
        status: 'IN_PROGRESS',
        // the moderators of the new group see it at once
        resubmissionAt: null,
      })
      expect(await handOn(ungrouped, gardenId, null)).toBe(true)
      expect(await rowOf(ungrouped)).toMatchObject({ creationGroupId: null, status: 'IN_PROGRESS' })
      expect(await handOn(ungrouped, null, choirId)).toBe(true)
      expect((await rowOf(ungrouped)).creationGroupId).toBe(choirId)
    })

    it('moves nothing where the request no longer stands in the group read before', async () => {
      const id = await file(bibi.id, 'in the garden', MORNING, gardenId)
      // a colleague handed it on in between
      await setState(id, { creationGroupId: choirId })
      expect(await handOn(id, gardenId, null)).toBe(false)
      expect((await rowOf(id)).creationGroupId).toBe(choirId)
      // and one read as of no group, which stands in one by now
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      await setState(ungrouped, { creationGroupId: gardenId })
      expect(await handOn(ungrouped, null, choirId)).toBe(false)
      expect((await rowOf(ungrouped)).creationGroupId).toBe(gardenId)
    })

    it('moves no closed, deleted or own request, none outside the scope and no missing one', async () => {
      const closed = await file(bibi.id, 'closed', MORNING, gardenId)
      await setState(closed, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      const deleted = await file(bibi.id, 'deleted', MORNING, gardenId)
      await setState(deleted, { status: 'DELETED', deletedAt: NOON, deletedBy: peter.id })
      const own = await file(peter.id, 'my own', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      expect(await handOn(closed, gardenId, null)).toBe(false)
      expect(await handOn(deleted, gardenId, null)).toBe(false)
      expect(await handOn(own, gardenId, null)).toBe(false)
      expect(await handOn(inChoir, choirId, gardenId, scope(['garden'], true))).toBe(false)
      expect(await handOn(inChoir + 1000, null, gardenId)).toBe(false)
      for (const [id, group] of [
        [closed, gardenId],
        [deleted, gardenId],
        [own, gardenId],
        [inChoir, choirId],
      ]) {
        expect((await rowOf(id)).creationGroupId).toBe(group)
      }
      // into a group outside the scope it may go: handing on is out of the own scope
      expect(await handOn(inChoir, choirId, null, scope(['choir'], false))).toBe(true)
    })
  })

  describe('a single request', () => {
    it('answers its owner where the scope reaches it, in any state', async () => {
      const id = await file(bibi.id, 'in the garden', MORNING, gardenId)
      expect(await dbSelectSupportTicketOwnerInScope(id, scope(['garden'], false))).toBe(bibi.id)
      await setState(id, { status: 'DELETED', deletedAt: NOON, deletedBy: peter.id })
      expect(await dbSelectSupportTicketOwnerInScope(id, scope(['garden'], false))).toBe(bibi.id)
      const ungrouped = await file(peter.id, 'no group', MORNING)
      expect(await dbSelectSupportTicketOwnerInScope(ungrouped, scope([], true))).toBe(peter.id)
      expect(await dbSelectSupportTicketOwnerInScope(ungrouped, EVERYTHING)).toBe(peter.id)
    })

    it('answers null outside the scope and for a missing request alike', async () => {
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      expect(await dbSelectSupportTicketOwnerInScope(inChoir, scope(['garden'], true))).toBeNull()
      expect(
        await dbSelectSupportTicketOwnerInScope(ungrouped, scope(['garden'], false)),
      ).toBeNull()
      expect(await dbSelectSupportTicketOwnerInScope(inChoir, scope([], false))).toBeNull()
      expect(await dbSelectSupportTicketOwnerInScope(inChoir + 1000, EVERYTHING)).toBeNull()
    })
  })

  // peter moderates; bibi asks, and peter asks once himself (K3)
  // The member's tick "the support may look at my matching".
  describe('the leave to look at the matching', () => {
    const allowed = async (creationGroupId: number | null = null) => {
      const id = await file(bibi.id, 'look at it', MORNING, creationGroupId)
      expect(await dbUpdateSupportTicketMatchingVisible({ id, userId: bibi.id }, true)).toBe(true)
      return id
    }
    const ownerFor = (id: number, within = EVERYTHING, moderatorId = peter.id) =>
      dbSelectVisibleMatchingOwner({ id, scope: within, moderatorId })

    it('is the member own to give and to take back', async () => {
      const id = await file(bibi.id, 'look at it', MORNING)
      expect(await ownerFor(id)).toBeNull()
      expect(await dbUpdateSupportTicketMatchingVisible({ id, userId: peter.id }, true)).toBe(false)
      expect(await ownerFor(id)).toBeNull()

      await dbUpdateSupportTicketMatchingVisible({ id, userId: bibi.id }, true)
      expect(await ownerFor(id)).toBe(bibi.id)
      await dbUpdateSupportTicketMatchingVisible({ id, userId: bibi.id }, false)
      expect(await ownerFor(id)).toBeNull()
    })

    it('holds within the groups of the moderator, and not for the member themself', async () => {
      const id = await allowed(gardenId)
      expect(await ownerFor(id, scope(['garden'], false))).toBe(bibi.id)
      expect(await ownerFor(id, scope(['choir'], false))).toBeNull()
      expect(await ownerFor(id, EVERYTHING, bibi.id)).toBeNull()
    })

    it.each(['CLOSED', 'DELETED'] as const)(
      'is over once the moderation set the request %s, also where it is opened again',
      async (status) => {
        const id = await allowed()
        await dbUpdateSupportTicketOfModerator(
          { id, statusIn: ['OPEN', 'IN_PROGRESS'], scope: EVERYTHING, moderatorId: peter.id },
          { status, resubmissionAt: null },
        )
        expect(await ownerFor(id)).toBeNull()
        expect(await dbUpdateSupportTicketMatchingVisible({ id, userId: bibi.id }, true)).toBe(
          false,
        )
        await setState(id, { status: 'OPEN' })
        expect(await ownerFor(id)).toBeNull()
      },
    )

    it('is over once the member closed the request, and stays with every other write', async () => {
      const id = await allowed()
      const memberSets = (status: SupportTicketStatus) =>
        dbUpdateSupportTicketOfOwner(
          { id, userId: bibi.id, statusIn: ALL },
          { status, closedAt: null, closedBy: null, resubmissionAt: null },
        )
      const moderator = { id, statusIn: ALL, scope: EVERYTHING, moderatorId: peter.id }
      await dbUpdateSupportTicketOfModerator(moderator, { resubmissionAt: LATER })
      await dbUpdateSupportTicketOfModerator(moderator, {
        status: 'IN_PROGRESS',
        resubmissionAt: null,
      })
      await memberSets('OPEN')
      expect(await ownerFor(id)).toBe(bibi.id)

      await memberSets('CLOSED')
      await memberSets('OPEN')
      expect(await ownerFor(id)).toBeNull()
    })
  })

  describe('acting on a request', () => {
    const ANSWERS_FROM: SupportTicketStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED']
    const A_QUESTION_BACK = {
      status: 'IN_PROGRESS',
      closedAt: null,
      closedBy: null,
      resubmissionAt: null,
    } as const
    const where = (id: number, statusIn: SupportTicketStatus[], within = EVERYTHING) => ({
      id,
      statusIn,
      scope: within,
      moderatorId: peter.id,
    })
    const answer = (id: number, within = EVERYTHING) =>
      dbUpdateSupportTicketOfModerator(where(id, ANSWERS_FROM, within), A_QUESTION_BACK)
    // a note: no state, only what becomes of the resubmission (K4)
    const note = (
      id: number,
      resubmissionAt: SupportTicketResubmission,
      statusIn = ANSWERS_FROM,
      within = EVERYTHING,
    ) => dbUpdateSupportTicketOfModerator(where(id, statusIn, within), { resubmissionAt })

    it('writes from each state it starts from, and from no other', async () => {
      for (const state of ALL) {
        const id = await file(bibi.id, `in state ${state}`, MORNING)
        await setState(id, { status: state, closedAt: NOON, closedBy: bibi.id })
        const written = await answer(id)
        expect([state, written]).toEqual([state, state !== 'DELETED'])
        expect(await rowOf(id)).toMatchObject(
          state === 'DELETED'
            ? { status: 'DELETED', closedAt: NOON, closedBy: bibi.id }
            : A_QUESTION_BACK,
        )
      }
    })

    it('closes and deletes with the moment and the moderator, from open and a question back only', async () => {
      const open = await file(bibi.id, 'open', MORNING)
      const asked = await file(bibi.id, 'asked', MORNING)
      await setState(asked, { status: 'IN_PROGRESS' })
      const closed = await file(bibi.id, 'closed', MORNING)
      await setState(closed, { status: 'CLOSED', closedAt: MORNING, closedBy: bibi.id })
      const closes = (id: number) =>
        dbUpdateSupportTicketOfModerator(where(id, ['OPEN', 'IN_PROGRESS']), {
          status: 'CLOSED',
          closedAt: NOON,
          closedBy: peter.id,
          resubmissionAt: null,
        })
      const deletes = (id: number) =>
        dbUpdateSupportTicketOfModerator(where(id, ['OPEN', 'IN_PROGRESS']), {
          status: 'DELETED',
          deletedAt: NOON,
          deletedBy: peter.id,
          resubmissionAt: null,
        })

      expect(await closes(open)).toBe(true)
      expect(await rowOf(open)).toMatchObject({
        status: 'CLOSED',
        closedAt: NOON,
        closedBy: peter.id,
      })
      expect(await deletes(asked)).toBe(true)
      expect(await rowOf(asked)).toMatchObject({
        status: 'DELETED',
        deletedAt: NOON,
        deletedBy: peter.id,
        closedAt: null,
      })
      // a closed one is neither closed again nor deleted
      expect(await closes(closed)).toBe(false)
      expect(await deletes(closed)).toBe(false)
      expect(await rowOf(closed)).toMatchObject({
        status: 'CLOSED',
        closedAt: MORNING,
        closedBy: bibi.id,
        deletedAt: null,
      })
    })

    it('answers true where nothing changes: an answer to a question back leaves one', async () => {
      const id = await file(bibi.id, 'asked', MORNING)
      await setState(id, { status: 'IN_PROGRESS' })
      expect(await answer(id)).toBe(true)
      expect(await rowOf(id)).toMatchObject(A_QUESTION_BACK)
    })

    it('writes in each branch of the scope what the scope reaches, and nothing outside it', async () => {
      const inGarden = await file(bibi.id, 'in the garden', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      const ungrouped = await file(bibi.id, 'no group', MORNING)
      const cases: [SupportTicketScope, number[]][] = [
        [EVERYTHING, [inGarden, inChoir, ungrouped]],
        [scope(['garden'], false), [inGarden]],
        [scope([], true), [ungrouped]],
        [scope(['choir'], true), [inChoir, ungrouped]],
        [scope([], false), []],
        [scope(['nobody-moderates-this'], false), []],
      ]
      for (const [within, reaches] of cases) {
        for (const id of [inGarden, inChoir, ungrouped]) {
          await setState(id, { status: 'OPEN' })
          expect([within, id, await answer(id, within)]).toEqual([within, id, reaches.includes(id)])
          expect((await rowOf(id)).status).toBe(reaches.includes(id) ? 'IN_PROGRESS' : 'OPEN')
        }
      }
    })

    it('writes nothing on the moderator own request, and nothing on a missing one', async () => {
      const own = await file(peter.id, 'my own question', MORNING)
      expect(await answer(own)).toBe(false)
      expect(await rowOf(own)).toMatchObject({ status: 'OPEN' })
      expect(await answer(own + 1000)).toBe(false)
    })

    it('sets the resubmission with a note and nothing else, whatever the member did just before', async () => {
      const id = await file(bibi.id, 'in the garden', MORNING, gardenId)
      // the member closed it just before the note: the note takes the state as it is now
      await setState(id, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      expect(await note(id, null)).toBe(true)
      expect(await rowOf(id)).toMatchObject({
        status: 'CLOSED',
        closedAt: NOON,
        closedBy: bibi.id,
        resubmissionAt: null,
      })
      await setState(id, { status: 'IN_PROGRESS', closedAt: null, closedBy: null })
      expect(await note(id, LATER, ['OPEN', 'IN_PROGRESS'])).toBe(true)
      expect(await rowOf(id)).toMatchObject({ status: 'IN_PROGRESS', resubmissionAt: LATER })
      // and a note without one takes it away
      expect(await note(id, null, ANSWERS_FROM, scope(['garden'], false))).toBe(true)
      expect(await rowOf(id)).toMatchObject({ status: 'IN_PROGRESS', resubmissionAt: null })
    })

    it('keeps with "keep" what the request has, and still finds the row', async () => {
      const id = await file(bibi.id, 'in the garden', MORNING, gardenId)
      // a colleague set one: a note whose box was not touched leaves it
      await setState(id, { resubmissionAt: LATER })
      expect(await note(id, 'keep')).toBe(true)
      expect(await rowOf(id)).toMatchObject({ status: 'OPEN', resubmissionAt: LATER })
      // the member wrote and took it away: the note does not put it back
      await setState(id, { resubmissionAt: null })
      expect(await note(id, 'keep')).toBe(true)
      expect((await rowOf(id)).resubmissionAt).toBeNull()
      // an answer keeps it too, and makes the request a question back
      await setState(id, { resubmissionAt: LATER })
      expect(
        await dbUpdateSupportTicketOfModerator(where(id, ANSWERS_FROM), {
          ...A_QUESTION_BACK,
          resubmissionAt: 'keep',
        }),
      ).toBe(true)
      expect(await rowOf(id)).toMatchObject({ status: 'IN_PROGRESS', resubmissionAt: LATER })
      // the condition holds as for any other write
      const own = await file(peter.id, 'my own', MORNING)
      expect(await note(own, 'keep')).toBe(false)
      expect(await note(id, 'keep', ANSWERS_FROM, scope(['choir'], false))).toBe(false)
    })

    it('sets no resubmission outside the scope, on a deleted request, on the own one or a missing one', async () => {
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      expect(await note(inChoir, LATER, ANSWERS_FROM, scope(['garden'], true))).toBe(false)
      const deleted = await file(bibi.id, 'deleted', MORNING)
      await setState(deleted, { status: 'DELETED', deletedAt: NOON, deletedBy: peter.id })
      expect(await note(deleted, LATER)).toBe(false)
      const own = await file(peter.id, 'my own', MORNING)
      expect(await note(own, LATER)).toBe(false)
      expect(await note(own + 1000, LATER)).toBe(false)
      for (const id of [inChoir, deleted, own]) {
        expect((await rowOf(id)).resubmissionAt).toBeNull()
      }
    })

    it('answers with a resubmission, and closing and deleting take one away', async () => {
      const asked = await file(bibi.id, 'asked', MORNING)
      expect(
        await dbUpdateSupportTicketOfModerator(where(asked, ANSWERS_FROM), {
          ...A_QUESTION_BACK,
          resubmissionAt: LATER,
        }),
      ).toBe(true)
      expect(await rowOf(asked)).toMatchObject({ status: 'IN_PROGRESS', resubmissionAt: LATER })
      expect(
        await dbUpdateSupportTicketOfModerator(where(asked, ['OPEN', 'IN_PROGRESS']), {
          status: 'CLOSED',
          closedAt: NOON,
          closedBy: peter.id,
          resubmissionAt: null,
        }),
      ).toBe(true)
      expect(await rowOf(asked)).toMatchObject({ status: 'CLOSED', resubmissionAt: null })
    })
  })

  describe('counting the open tab', () => {
    it('counts the open and the questions back apart, the closed and the deleted not', async () => {
      await file(bibi.id, 'open 1', MORNING)
      await file(bibi.id, 'open 2', MORNING, gardenId)
      const asked = await file(bibi.id, 'asked', MORNING)
      await setState(asked, { status: 'IN_PROGRESS' })
      const closed = await file(bibi.id, 'closed', MORNING)
      await setState(closed, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      const deleted = await file(bibi.id, 'deleted', MORNING)
      await setState(deleted, { status: 'DELETED', deletedAt: NOON, deletedBy: peter.id })
      // the moderator's own counts as the tab lists it
      await file(peter.id, 'my own', MORNING)

      expect(await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON)).toEqual({
        forModeration: 3,
        forMember: 1,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
    })

    it('counts "Meine Gruppen" in the three, and the rest of the scope elsewhere (MG2)', async () => {
      await file(bibi.id, 'in the garden', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      await setState(inChoir, { status: 'IN_PROGRESS' })
      await file(bibi.id, 'no group', MORNING)
      const gardenWaits = await file(bibi.id, 'garden waits', MORNING, gardenId)
      await setState(gardenWaits, { resubmissionAt: LATER })
      const ungroupedWaits = await file(bibi.id, 'no group waits', MORNING)
      await setState(ungroupedWaits, { status: 'IN_PROGRESS', resubmissionAt: LATER })
      const closed = await file(bibi.id, 'closed', MORNING, choirId)
      await setState(closed, { status: 'CLOSED', closedAt: NOON, closedBy: bibi.id })
      const handled = (groupIds: number[], untagged: boolean, off = false) => ({
        groupIds,
        untagged,
        off,
      })

      // the garden: the choir's question back and the request of no group count elsewhere -- no
      // group is not ticked --, and so does the request of no group that waits
      expect(
        await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON, handled([gardenId], false)),
      ).toEqual({
        forModeration: 1,
        forMember: 0,
        onResubmission: 1,
        elsewhere: 2,
        elsewhereOnResubmission: 1,
      })
      // with no group ticked besides, both requests of no group are mine
      expect(
        await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON, handled([gardenId], true)),
      ).toEqual({
        forModeration: 2,
        forMember: 0,
        onResubmission: 2,
        elsewhere: 1,
        elsewhereOnResubmission: 0,
      })
      // off, with the garden ticked behind it: none of it is mine (MG5)
      expect(
        await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON, handled([gardenId], true, true)),
      ).toEqual({
        forModeration: 0,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 3,
        elsewhereOnResubmission: 2,
      })
      // without a choice everything is mine, and nothing is elsewhere
      const asBefore = await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON)
      expect(asBefore).toEqual({
        forModeration: 2,
        forMember: 1,
        onResubmission: 2,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      // whatever is chosen, no request counts twice or nowhere: the five add up to the three
      const sum = (counts: typeof asBefore) =>
        counts.forModeration +
        counts.forMember +
        counts.onResubmission +
        counts.elsewhere +
        counts.elsewhereOnResubmission
      for (const choice of [
        handled([gardenId], false),
        handled([choirId], false),
        handled([], true),
        handled([gardenId, choirId], true),
        handled([], false),
        // off: nothing is mine, everything of the scope is elsewhere (MG5)
        handled([gardenId], true, true),
        handled([], false, true),
      ]) {
        expect([
          choice,
          sum(await dbCountOpenSupportTicketsInScope(EVERYTHING, NOON, choice)),
        ]).toEqual([choice, sum(asBefore)])
      }
      // and nothing beyond the scope: the choir under a scope of the garden leaves the garden elsewhere
      expect(
        await dbCountOpenSupportTicketsInScope(
          scope(['garden'], false),
          NOON,
          handled([choirId], true),
        ),
      ).toEqual({
        forModeration: 0,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 1,
        elsewhereOnResubmission: 1,
      })
    })

    it('counts in each branch of the scope what the scope reaches, and nothing outside it', async () => {
      await file(bibi.id, 'in the garden', MORNING, gardenId)
      const inChoir = await file(bibi.id, 'in the choir', MORNING, choirId)
      await setState(inChoir, { status: 'IN_PROGRESS' })
      await file(bibi.id, 'no group', MORNING)

      expect(await dbCountOpenSupportTicketsInScope(scope(['garden'], false), NOON)).toEqual({
        forModeration: 1,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      expect(await dbCountOpenSupportTicketsInScope(scope(['choir'], true), NOON)).toEqual({
        forModeration: 1,
        forMember: 1,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      expect(await dbCountOpenSupportTicketsInScope(scope([], true), NOON)).toEqual({
        forModeration: 1,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
      expect(await dbCountOpenSupportTicketsInScope(scope([], false), NOON)).toEqual({
        forModeration: 0,
        forMember: 0,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
      })
    })
  })
})
