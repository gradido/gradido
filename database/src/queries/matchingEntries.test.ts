// AI-GENERATED — not an architecture reference

import { eq, inArray } from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { Uuid } from 'shared'
import { AppDatabase, DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { MatchingEntrySelect, matchingEntriesTable, usersTable } from '../schemas'
import { createCommunity } from '../seeds/community'
import { userFactoryDrizzle } from '../seeds/factory/user'
import { bibiBloxberg } from '../seeds/users/bibi-bloxberg'
import { bobBaumeister } from '../seeds/users/bob-baumeister'
import { peterLustig } from '../seeds/users/peter-lustig'
import { raeuberHotzenplotz } from '../seeds/users/raeuber-hotzenplotz'
import { dbDeleteAllRowsExceptMigrations } from './informationSchemaTables'
import {
  dbCountActiveMatchingEntries,
  dbCountMatchingEntriesByType,
  dbCountMatchingEntriesByTypeByWeek,
  dbCountMembersWithActiveEntry,
  dbDeleteMatchingEntryByUuid,
  dbInsertMatchingEntry,
  dbSelectActiveMatchingEntriesByUserIds,
  dbSelectMatchingEntriesByUserId,
  dbSelectMatchingEntriesNeedingKeying,
  dbSelectMatchingEntryByUuid,
  dbSelectPublishableMatchingEntry,
  dbSetMatchingEntryActive,
  dbSetMatchingEntryExactSentence,
  dbSetUndecidedExactSentence,
  dbUpdateMatchingEntry,
  dbWriteMatchingEntryKeying,
  type MatchingEntryContent,
  type MatchingEntryKeying,
} from './matchingEntries'
import { dbUserUpdateField } from './user'

// the entries by name, each a uuid of its own for the whole run
const entryUuids = new Map<string, Uuid>()
const uuidOf = (name: string): Uuid => {
  const known = entryUuids.get(name) ?? Uuid.v4()
  entryUuids.set(name, known)
  return known
}

const appDB = AppDatabase.getInstance()
let db: MySql2Database

const rowOf = async (uuid: Uuid) => {
  const rows = await db
    .select()
    .from(matchingEntriesTable)
    .where(eq(matchingEntriesTable.uuid, uuid))
  return rows.at(0)
}

beforeAll(async () => {
  await appDB.init()
  db = drizzleDb()
  await db.delete(matchingEntriesTable)
})
afterAll(async () => {
  await appDB.destroy()
})

describe('matchingEntries query test', () => {
  it('should insert a new matching entry', async () => {
    const result = await dbInsertMatchingEntry({
      uuid: uuidOf('uuid-offer'),
      userId: 1,
      matchingType: 'OFFER',
      summary: 'Ich repariere Fahrraeder',
      details: 'Auch Lastenraeder',
      remote: false,
      active: true,
    })
    expect(result.success).toBe(true)

    const rows = await db.select().from(matchingEntriesTable)
    expect(rows).toHaveLength(1)
    expect(rows).toMatchObject([
      {
        uuid: uuidOf('uuid-offer'),
        userId: 1,
        matchingType: 'OFFER',
        summary: 'Ich repariere Fahrraeder',
      },
    ])
  })

  // These two values are forwarded to the GMS as JSON. The column is tinyint(1), so a
  // plain tinyint() mapping would hand out 1 and 0 — true and false is what the outside
  // has always been given, and what the GraphQL layer declares.
  it('should read remote and active back as booleans, not as 1 and 0', async () => {
    const row = await rowOf(uuidOf('uuid-offer'))
    expect(row?.remote).toBe(false)
    expect(row?.active).toBe(true)
  })

  it('should find an entry by its uuid', async () => {
    const result = await dbSelectMatchingEntryByUuid(uuidOf('uuid-offer'))
    expect(result.success).toBe(true)
    expect(result.success && result.value.summary).toBe('Ich repariere Fahrraeder')
  })

  // Not scoped to an owner on purpose: the caller has to be able to tell "no such entry"
  // from "not yours", because it reports the two differently.
  it('should find an entry regardless of who owns it', async () => {
    const result = await dbSelectMatchingEntryByUuid(uuidOf('uuid-offer'))
    expect(result.success && result.value.userId).toBe(1)
  })

  it('should report a missing entry as an expected failure', async () => {
    const result = await dbSelectMatchingEntryByUuid(uuidOf('uuid-does-not-exist'))
    expect(result.success).toBe(false)
  })

  it('should list a members own entries, newest change first', async () => {
    await db.insert(matchingEntriesTable).values([
      {
        uuid: uuidOf('uuid-edited-long-ago'),
        userId: 2,
        matchingType: 'NEED',
        summary: 'Suche Kinderbetreuung',
        details: null,
        remote: false,
        active: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        uuid: uuidOf('uuid-edited-recently'),
        userId: 2,
        matchingType: 'INTEREST',
        summary: 'Permakultur',
        details: null,
        remote: true,
        active: true,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-06-01T00:00:00.000Z'),
      },
    ])

    const entries = await dbSelectMatchingEntriesByUserId(2)
    expect(entries.map((entry) => entry.uuid)).toEqual([
      uuidOf('uuid-edited-recently'),
      uuidOf('uuid-edited-long-ago'),
    ])
  })

  // The list a member manages is not the list others can find: a paused entry stays here
  // and disappears only from the GMS.
  it('should list paused entries too, because they are still the members own', async () => {
    await dbSetMatchingEntryActive(uuidOf('uuid-edited-long-ago'), false)
    const entries = await dbSelectMatchingEntriesByUserId(2)
    expect(entries).toHaveLength(2)
  })

  it('should return an empty list for a member without entries', async () => {
    expect(await dbSelectMatchingEntriesByUserId(999)).toEqual([])
  })

  it('should collect the live entries of several members and leave the paused ones out', async () => {
    const entries = await dbSelectActiveMatchingEntriesByUserIds([1, 2])
    expect(entries.map((entry) => entry.uuid).sort((a, b) => a.compare(b))).toEqual([
      ...[uuidOf('uuid-edited-recently'), uuidOf('uuid-offer')].sort((a, b) => a.compare(b)),
    ])
  })

  // Guards the early return: inArray with no values has no meaningful SQL form, so this
  // must not reach the database at all.
  it('should answer an empty list of members without asking the database', async () => {
    expect(await dbSelectActiveMatchingEntriesByUserIds([])).toEqual([])
  })

  it('should overwrite what the member wrote', async () => {
    const result = await dbUpdateMatchingEntry((await rowOf(uuidOf('uuid-offer')))!, {
      matchingType: 'OFFER',
      summary: 'Ich repariere Fahrraeder und Lastenraeder',
      details: null,
      remote: true,
    })
    expect(result.success).toBe(true)

    const row = await rowOf(uuidOf('uuid-offer'))
    expect(row).toMatchObject({
      summary: 'Ich repariere Fahrraeder und Lastenraeder',
      details: null,
      remote: true,
    })
  })

  // Saving without editing is the commonest write there is. mysql2 connects with
  // FOUND_ROWS, so the row is reported as affected even though no value changed — this
  // pins that down, because the success check is written against `affectedRows === 1`
  // and would turn the whole case into "no such entry" if the flag ever went away.
  it('should report success when the member saves without changing anything', async () => {
    const before = await rowOf(uuidOf('uuid-offer'))
    const unchanged = {
      matchingType: before!.matchingType,
      summary: before!.summary,
      details: before!.details,
      remote: before!.remote,
    }

    const result = await dbUpdateMatchingEntry(before!, unchanged)
    expect(result.success).toBe(true)
  })

  // What the stamp in the query is actually for. MySQL's ON UPDATE clause fires only
  // when some value changes, so on an unchanged save the column would stand still and
  // the entry would keep its old place in a list ordered by it. Backdated first,
  // because two writes in the same millisecond would prove nothing.
  it('should move an unchanged save up in the list order', async () => {
    const backdated = new Date('2024-01-01T00:00:00.000Z')
    await db
      .update(matchingEntriesTable)
      .set({ updatedAt: backdated })
      .where(eq(matchingEntriesTable.uuid, uuidOf('uuid-offer')))

    const before = await rowOf(uuidOf('uuid-offer'))
    await dbUpdateMatchingEntry(before!, {
      matchingType: before!.matchingType,
      summary: before!.summary,
      details: before!.details,
      remote: before!.remote,
    })

    const after = await rowOf(uuidOf('uuid-offer'))
    expect(after!.updatedAt.getTime()).toBeGreaterThan(backdated.getTime())
  })

  it('should report a missing entry when updating one that is not there', async () => {
    const gone = { ...(await rowOf(uuidOf('uuid-offer')))!, uuid: uuidOf('uuid-does-not-exist') }
    const result = await dbUpdateMatchingEntry(gone, {
      matchingType: 'OFFER',
      summary: 'nichts',
      details: null,
      remote: false,
    })
    expect(result.success).toBe(false)
  })

  it('should pause and resume an entry', async () => {
    expect((await dbSetMatchingEntryActive(uuidOf('uuid-offer'), false)).success).toBe(true)
    expect((await rowOf(uuidOf('uuid-offer')))?.active).toBe(false)

    expect((await dbSetMatchingEntryActive(uuidOf('uuid-offer'), true)).success).toBe(true)
    expect((await rowOf(uuidOf('uuid-offer')))?.active).toBe(true)
  })

  // Same reasoning as the unchanged save above.
  it('should report success when pausing an entry that is already paused', async () => {
    await dbSetMatchingEntryActive(uuidOf('uuid-offer'), false)
    const result = await dbSetMatchingEntryActive(uuidOf('uuid-offer'), false)
    expect(result.success).toBe(true)
  })

  it('should report a missing entry when pausing one that is not there', async () => {
    const result = await dbSetMatchingEntryActive(uuidOf('uuid-does-not-exist'), false)
    expect(result.success).toBe(false)
  })

  it('should delete an entry', async () => {
    const result = await dbDeleteMatchingEntryByUuid(uuidOf('uuid-offer'))
    expect(result.success).toBe(true)
    expect(await rowOf(uuidOf('uuid-offer'))).toBeUndefined()
  })

  // The entry an event link noted is made in the transaction that takes the note away
  // (dbTakeEventMatchingEntry): both go together, or neither.
  it('should write in the callers transaction, and go back with it', async () => {
    class Undone extends Error {}
    await db
      .transaction(async (tx: DrizzleTransaction) => {
        await dbInsertMatchingEntry(
          {
            uuid: uuidOf('uuid-in-a-transaction'),
            userId: 7,
            matchingType: 'interest',
            summary: 'Kongress X',
            details: null,
            remote: true,
            active: true,
          },
          tx,
        )
        // Seen inside the transaction, by the list of the member's own entries as well.
        expect((await dbSelectMatchingEntriesByUserId(7, tx)).map((e) => e.uuid)).toContainEqual(
          uuidOf('uuid-in-a-transaction'),
        )
        throw new Undone()
      })
      .catch((error) => {
        if (!(error instanceof Undone)) {
          throw error
        }
      })

    expect(await rowOf(uuidOf('uuid-in-a-transaction'))).toBeUndefined()
  })

  it('should report a missing entry when deleting one that is already gone', async () => {
    const result = await dbDeleteMatchingEntryByUuid(uuidOf('uuid-offer'))
    expect(result.success).toBe(false)
  })
})

// The words a language model works out for an entry, and the two things that decide
// when they are worth anything: whether they still describe what the member wrote, and
// whether the member agreed to be published at all.
describe('the keying of a matching entry', () => {
  const KEYED = 901
  const NOT_ALLOWED = 902
  const DELETED = 903
  const FOREIGN = 904

  const keying = (overrides: Partial<MatchingEntryKeying> = {}): MatchingEntryKeying => ({
    keyWords: ['fahrradreparatur', 'fahrrad'],
    keySubject: 'fahrrad',
    keyActivity: 'reparieren',
    keyCategory: 'reparatur',
    keyArea: 'mobilitaet',
    keyActor: 'fahrradmechaniker',
    keySoughtActor: null,
    keyTraits: ['professionell'],
    instructionVersion: 'gms176-1',
    ...overrides,
  })

  const anEntry = async (
    uuid: Uuid,
    userId: number,
    summary: string,
    { active = true, details = null }: { active?: boolean; details?: string | null } = {},
  ) => {
    await dbDeleteMatchingEntryByUuid(uuid)
    await dbInsertMatchingEntry({
      uuid,
      userId,
      matchingType: 'OFFER',
      summary,
      details,
      remote: false,
      active,
    })
  }

  /** The entry as the keying run reads it before asking the model - what the guard gets. */
  const asRead = async (uuid: Uuid) => (await rowOf(uuid))!

  beforeAll(async () => {
    const HOME_COMMUNITY = Uuid.parse('11111111-1111-4111-8111-111111111111')

    await db
      .delete(usersTable)
      .where(inArray(usersTable.id, [KEYED, NOT_ALLOWED, DELETED, FOREIGN]))
    await db.insert(usersTable).values([
      {
        id: KEYED,
        gradidoId: Uuid.parse('90000000-0000-4000-8000-000000000901'),
        alias: 'keyed',
        language: 'de',
        gmsAllowed: 1,
        communityUuid: HOME_COMMUNITY,
      },
      // A member who has NOT agreed to take part in the GMS. Their entries stay in
      // their own list and must never be keyed: the words would land in a table every
      // community reads, and they declined exactly that.
      {
        id: NOT_ALLOWED,
        gradidoId: Uuid.parse('90000000-0000-4000-8000-000000000902'),
        alias: 'notAllowed',
        language: 'de',
        gmsAllowed: 0,
        communityUuid: HOME_COMMUNITY,
      },
      // A member who deleted their account. Only soft-deleted, so nothing but the
      // query itself stops their entries from being worked out.
      {
        id: DELETED,
        gradidoId: Uuid.parse('90000000-0000-4000-8000-000000000903'),
        alias: 'deletedOne',
        language: 'de',
        gmsAllowed: 1,
        deletedAt: new Date(),
        communityUuid: HOME_COMMUNITY,
      },
      // A member of ANOTHER community, as the federation stores them: same table,
      // same shape. No local path gives such a row an entry - this builds the state
      // the query must refuse rather than the state it happens to avoid.
      {
        id: FOREIGN,
        gradidoId: Uuid.parse('90000000-0000-4000-8000-000000000904'),
        language: 'de',
        alias: 'farAway',
        gmsAllowed: 1,
        foreign: 1,
        communityUuid: Uuid.parse('99999999-9999-4999-8999-999999999999'),
      },
    ])
  })

  afterEach(async () => {
    await db.delete(matchingEntriesTable)
  })

  afterAll(async () => {
    await db
      .delete(usersTable)
      .where(inArray(usersTable.id, [KEYED, NOT_ALLOWED, DELETED, FOREIGN]))
  })

  describe('dbWriteMatchingEntryKeying', () => {
    it('stores what the model worked out', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder', {
        details: 'Auch Lastenraeder',
      })

      const written = await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())
      expect(written.success).toBe(true)

      const row = await rowOf(uuidOf('uuid-key-1'))
      expect(row).toMatchObject({
        keyWords: ['fahrradreparatur', 'fahrrad'],
        keySubject: 'fahrrad',
        keyActor: 'fahrradmechaniker',
        keyTraits: ['professionell'],
        instructionVersion: 'gms176-1',
      })
      expect(row!.keyedAt).not.toBeNull()
    })

    // ⭐ The race this guard is for: between reading an entry for the keying run and
    // writing the answer, the member rewrote it - and that rewrite already cleared the
    // keying to schedule a fresh one. Writing anyway would pin words about the OLD
    // sentence onto the new entry, and nothing would notice: the row would look keyed.
    it('refuses to write words about a sentence the member has replaced', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')

      const written = await dbWriteMatchingEntryKeying(
        { ...(await asRead(uuidOf('uuid-key-1'))), summary: 'Ich gebe Klavierunterricht' },
        keying(),
      )
      expect(written.success).toBe(false)

      const row = await rowOf(uuidOf('uuid-key-1'))
      expect(row!.keyWords).toBeNull()
      expect(row!.instructionVersion).toBeNull()
    })

    // The channel is given to the model, and the instruction fills `gesuchter_beruf`
    // only on the "sucht" one - so an offer flipped to a need gets a different keying.
    // Guarding on the sentence alone would let an in-flight call write the offer's
    // words onto the need, set the instruction version, and drop it off the list for
    // good.
    it('refuses to write words computed for the other channel', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')

      const written = await dbWriteMatchingEntryKeying(
        { ...(await asRead(uuidOf('uuid-key-1'))), matchingType: 'NEED' },
        keying(),
      )
      expect(written.success).toBe(false)
      expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toBeNull()
    })

    // The details tell the model how the sentence is meant, so new details can give
    // the same sentence other words. What the model was shown, on the left; what the
    // member has saved since, on the right.
    it.each([
      ['rewritten', 'Im Fitnessstudio', 'Beim Programmieren'],
      ['added', null, 'Beim Programmieren'],
      ['taken out', 'Beim Programmieren', null],
    ])(
      'refuses to write words computed from details the member has %s since',
      async (_how, shown, now) => {
        await anEntry(uuidOf('uuid-key-1'), KEYED, 'Performance-Optimierungen', { details: now })

        const written = await dbWriteMatchingEntryKeying(
          { ...(await asRead(uuidOf('uuid-key-1'))), details: shown },
          keying(),
        )
        expect(written.success).toBe(false)
        expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toBeNull()
      },
    )

    // ⛔ The column's collation, `utf8mb4_unicode_ci`, calls each of these pairs equal;
    // JavaScript, and so `keyingDescribes`, does not - it has already cleared the keying.
    // Compared by the collation, the words about the old spelling would be written onto
    // the new one, and the entry would drop off the list with them.
    it.each([
      ['case', 'beim programmieren', 'Beim Programmieren'],
      ['an accent', 'Cafe', 'Café'],
      ['a trailing space', 'Beim Programmieren', 'Beim Programmieren '],
    ])(
      'refuses words computed from details that differ from today only in %s',
      async (_what, shown, now) => {
        await anEntry(uuidOf('uuid-key-1'), KEYED, 'Performance-Optimierungen', { details: now })

        const written = await dbWriteMatchingEntryKeying(
          { ...(await asRead(uuidOf('uuid-key-1'))), details: shown },
          keying(),
        )
        expect(written.success).toBe(false)
        expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toBeNull()
      },
    )

    it.each([
      ['case', 'ich repariere fahrraeder', 'Ich repariere Fahrraeder'],
      ['an accent', 'Ich repariere Fahrrader', 'Ich repariere Fahrräder'],
      ['a trailing space', 'Ich repariere Fahrraeder', 'Ich repariere Fahrraeder '],
    ])(
      'refuses words about a sentence that differs from today only in %s',
      async (_what, shown, now) => {
        await anEntry(uuidOf('uuid-key-1'), KEYED, now)

        const written = await dbWriteMatchingEntryKeying(
          { ...(await asRead(uuidOf('uuid-key-1'))), summary: shown },
          keying(),
        )
        expect(written.success).toBe(false)
        expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toBeNull()
      },
    )

    // ⛔ `details = NULL` is never true in SQL. A guard that compared a NULL with `=`
    // would refuse every entry without details, on every pass - and the run would pay
    // for its model call again each time.
    it('stores it for an entry that had no details then and has none now', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder', { details: null })

      const written = await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())
      expect(written.success).toBe(true)
      expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toEqual(['fahrradreparatur', 'fahrrad'])
    })
  })

  describe('dbUpdateMatchingEntry and the keying', () => {
    it('clears the keying when the member rewrites the sentence', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      const stored = (await rowOf(uuidOf('uuid-key-1')))!
      await dbUpdateMatchingEntry(stored, {
        matchingType: stored.matchingType,
        summary: 'Ich gebe Klavierunterricht',
        details: null,
        remote: false,
      })

      // Gone - ALL of it, not the four columns that happen to be checked elsewhere.
      // The clearing constant carries ten, and a column dropped from it would leave
      // one keyed field describing a sentence nobody wrote.
      const row = await rowOf(uuidOf('uuid-key-1'))
      expect(row!.summary).toBe('Ich gebe Klavierunterricht')
      expect({
        keyWords: row!.keyWords,
        keySubject: row!.keySubject,
        keyActivity: row!.keyActivity,
        keyCategory: row!.keyCategory,
        keyArea: row!.keyArea,
        keyActor: row!.keyActor,
        keySoughtActor: row!.keySoughtActor,
        keyTraits: row!.keyTraits,
        instructionVersion: row!.instructionVersion,
        keyedAt: row!.keyedAt,
      }).toEqual({
        keyWords: null,
        keySubject: null,
        keyActivity: null,
        keyCategory: null,
        keyArea: null,
        keyActor: null,
        keySoughtActor: null,
        keyTraits: null,
        instructionVersion: null,
        keyedAt: null,
      })
    })

    it('clears it on a change of channel too, which the model is told about', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      const stored = (await rowOf(uuidOf('uuid-key-1')))!
      await dbUpdateMatchingEntry(stored, {
        matchingType: 'NEED',
        summary: stored.summary,
        details: null,
        remote: false,
      })

      expect((await rowOf(uuidOf('uuid-key-1')))!.keyWords).toBeNull()
    })

    // The model reads the details as the key to an ambiguous sentence, so a keying
    // made with other details may describe something else - "Performance-Optimierungen"
    // is software with "Beim Programmieren" and sport with "Im Fitnessstudio".
    it.each([
      ['rewritten', 'Beim Programmieren', 'Im Fitnessstudio'],
      ['added', null, 'Beim Programmieren'],
      ['taken out', 'Beim Programmieren', null],
    ])('clears it when the member has %s the details', async (_how, before, after) => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Performance-Optimierungen', { details: before })
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      const stored = (await rowOf(uuidOf('uuid-key-1')))!
      // Keyed before the change - without this the test would pass on an entry the
      // write never reached.
      expect(stored.keyWords).not.toBeNull()
      await dbUpdateMatchingEntry(stored, {
        matchingType: stored.matchingType,
        summary: stored.summary,
        details: after,
        remote: false,
      })

      const row = await rowOf(uuidOf('uuid-key-1'))
      expect(row!.details).toBe(after)
      expect(row!.keyWords).toBeNull()
      expect(row!.instructionVersion).toBeNull()
    })

    it('keeps it when nothing the model is shown has changed', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder', {
        details: 'Auch Lastenraeder',
      })
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      const stored = (await rowOf(uuidOf('uuid-key-1')))!
      await dbUpdateMatchingEntry(stored, {
        matchingType: stored.matchingType,
        summary: stored.summary,
        details: stored.details,
        remote: true,
      })

      // "From anywhere" is not something the model is told about, so switching it
      // must not cost a model call - and the same details, saved again, neither.
      const row = await rowOf(uuidOf('uuid-key-1'))
      expect(row!.remote).toBe(true)
      expect(row!.keyWords).toEqual(['fahrradreparatur', 'fahrrad'])
      expect(row!.instructionVersion).toBe('gms176-1')
    })
  })

  // ⛔ The read that stands between a member pausing their entry and that entry
  // reappearing in everyone's search. A model call takes seconds; everything this
  // guards against happens in seconds.
  describe('dbSelectPublishableMatchingEntry', () => {
    it('gives back the entry as it stands NOW, not as it was read before', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      const before = (await rowOf(uuidOf('uuid-key-1')))!

      // The member switches "from anywhere" on while the model call is out. That does
      // not clear the keying - rightly, the model is not told about it - so nothing
      // else would stop the run from publishing the old row over the change.
      await dbUpdateMatchingEntry(before, {
        matchingType: before.matchingType,
        summary: before.summary,
        details: before.details,
        remote: true,
      })

      const fresh = await dbSelectPublishableMatchingEntry(uuidOf('uuid-key-1'))
      expect(fresh?.entry.remote).toBe(true)
      expect(fresh?.userGradidoId).toEqual(Uuid.parse('90000000-0000-4000-8000-000000000901'))
    })

    // Pausing DELETES the entry from the GMS. Publishing it after that would put it
    // back into the global search, and nothing anywhere would remove it again.
    it('gives back nothing for an entry the member has paused', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await dbSetMatchingEntryActive(uuidOf('uuid-key-1'), false)

      expect(await dbSelectPublishableMatchingEntry(uuidOf('uuid-key-1'))).toBeUndefined()
    })

    it('gives back nothing for a member who has left the GMS', async () => {
      await anEntry(uuidOf('uuid-key-2'), NOT_ALLOWED, 'Ich backe Brot')

      expect(await dbSelectPublishableMatchingEntry(uuidOf('uuid-key-2'))).toBeUndefined()
    })

    it('gives back nothing for a member who deleted their account', async () => {
      await anEntry(uuidOf('uuid-key-4'), DELETED, 'Ich verleihe Werkzeug')

      expect(await dbSelectPublishableMatchingEntry(uuidOf('uuid-key-4'))).toBeUndefined()
    })

    it('gives back nothing for a member of another community', async () => {
      await anEntry(uuidOf('uuid-key-5'), FOREIGN, 'Ich mache Fotos')

      expect(await dbSelectPublishableMatchingEntry(uuidOf('uuid-key-5'))).toBeUndefined()
    })

    it('gives back nothing for an entry that is gone', async () => {
      expect(await dbSelectPublishableMatchingEntry(uuidOf('uuid-does-not-exist'))).toBeUndefined()
    })
  })

  describe('dbSelectMatchingEntriesNeedingKeying', () => {
    it('finds an entry that was never keyed', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Performance-Optimierungen', {
        details: 'Beim Programmieren',
      })

      const pending = await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)
      expect(pending.map((row) => row.entry.uuid)).toEqual([uuidOf('uuid-key-1')])
      expect(pending[0].userLanguage).toBe('de')
      expect(pending[0].userGradidoId).toEqual(Uuid.parse('90000000-0000-4000-8000-000000000901'))
      // The model is shown the details, and the run takes them from here. Its own tests
      // hand it made-up rows and cannot see a select that stops carrying them: the
      // entries would simply be keyed without their details, and nothing would fail.
      expect(pending[0].entry.details).toBe('Beim Programmieren')
    })

    it('leaves an entry alone once it carries the current instruction', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      expect(await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)).toEqual([])
    })

    // ★ The one that makes "improve the instruction on real entries" a routine rather
    // than a one-way street: raise the version and every entry is work again.
    it('finds an entry again when the instruction has moved on', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await dbWriteMatchingEntryKeying(await asRead(uuidOf('uuid-key-1')), keying())

      const pending = await dbSelectMatchingEntriesNeedingKeying('gms176-2', 10)
      expect(pending.map((row) => row.entry.uuid)).toEqual([uuidOf('uuid-key-1')])
    })

    it('leaves out a paused entry, which nobody can find anyway', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder', { active: false })

      expect(await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)).toEqual([])
    })

    // ⛔ Keying sends words derived from what a member wrote into a table every
    // community reads. A member who declined publication declined that too.
    it('leaves out the entry of a member who is not in the GMS', async () => {
      await anEntry(uuidOf('uuid-key-2'), NOT_ALLOWED, 'Ich backe Brot')

      expect(await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)).toEqual([])
    })

    // ⛔ The account is gone and so is the GMS copy. Words coined out of what they
    // wrote would be the one trace of them that outlives the deletion, in a table
    // every community reads.
    it('leaves out the entry of a member who deleted their account', async () => {
      await anEntry(uuidOf('uuid-key-4'), DELETED, 'Ich verleihe Werkzeug')

      expect(await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)).toEqual([])
    })

    it('leaves out the entry of a member of another community', async () => {
      await anEntry(uuidOf('uuid-key-5'), FOREIGN, 'Ich mache Fotos')

      expect(await dbSelectMatchingEntriesNeedingKeying('gms176-1', 10)).toEqual([])
    })

    it('honours the limit and takes the oldest first', async () => {
      await anEntry(uuidOf('uuid-key-1'), KEYED, 'Ich repariere Fahrraeder')
      await anEntry(uuidOf('uuid-key-3'), KEYED, 'Ich backe Brot')

      const pending = await dbSelectMatchingEntriesNeedingKeying('gms176-1', 1)
      expect(pending.map((row) => row.entry.uuid)).toEqual([uuidOf('uuid-key-1')])
    })
  })
})

// The "genau" of an entry (KA-020): three states, and the two writes that move it -- a project
// link sets it where it was never decided, an edit to the sentence or the kind takes it back.
describe('the "genau" of a matching entry', () => {
  const MEMBER = 905
  const SENTENCE = 'Ich liebe Kongress Frequency Healing'

  const anInterest = async (
    uuid: Uuid,
    exactSentence?: boolean | null,
  ): Promise<MatchingEntrySelect> => {
    await dbInsertMatchingEntry({
      uuid,
      userId: MEMBER,
      matchingType: 'interest',
      summary: SENTENCE,
      details: null,
      remote: true,
      active: true,
      ...(exactSentence === undefined ? {} : { exactSentence }),
    })
    return (await rowOf(uuid))!
  }

  const edit = (stored: MatchingEntrySelect, change: Partial<MatchingEntryContent>) =>
    dbUpdateMatchingEntry(stored, {
      matchingType: stored.matchingType,
      summary: stored.summary,
      details: stored.details,
      remote: stored.remote,
      ...change,
    })

  afterEach(async () => {
    await db.delete(matchingEntriesTable)
  })

  it('is never decided for an entry made without it, and reads true and false back as such', async () => {
    expect((await anInterest(uuidOf('uuid-exact-none'))).exactSentence).toBeNull()
    expect((await anInterest(uuidOf('uuid-exact-on'), true)).exactSentence).toBe(true)
    expect((await anInterest(uuidOf('uuid-exact-off'), false)).exactSentence).toBe(false)
  })

  describe('dbSetUndecidedExactSentence', () => {
    it('sets it where it was never decided, and says so', async () => {
      const found = await anInterest(uuidOf('uuid-exact-1'))
      expect(await dbSetUndecidedExactSentence(found)).toBe(true)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBe(true)
    })

    it.each([[true], [false]])('leaves it at %s, and says it set nothing', async (decided) => {
      const found = await anInterest(uuidOf('uuid-exact-1'), decided)
      expect(await dbSetUndecidedExactSentence(found)).toBe(false)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBe(decided)
    })

    it('sets nothing for an entry that is not there, and touches no other', async () => {
      const other = await anInterest(uuidOf('uuid-exact-1'))
      expect(await dbSetUndecidedExactSentence({ ...other, uuid: uuidOf('uuid-exact-gone') })).toBe(
        false,
      )
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })

    // The row as the link read it was live; the member paused it in between.
    it('keeps a pause made after the link found the entry', async () => {
      const found = await anInterest(uuidOf('uuid-exact-1'))
      await dbSetMatchingEntryActive(uuidOf('uuid-exact-1'), false)
      expect(await dbSetUndecidedExactSentence(found)).toBe(true)
      expect(await rowOf(uuidOf('uuid-exact-1'))).toMatchObject({
        exactSentence: true,
        active: false,
      })
    })

    it.each<[string, Partial<MatchingEntryContent>]>([
      ['the sentence', { summary: 'Ich liebe Kongress Heilung' }],
      ['only the case of the sentence', { summary: SENTENCE.toUpperCase() }],
      ['the kind', { matchingType: 'offer' }],
    ])('sets nothing where %s changed after the link found the entry', async (_what, change) => {
      const found = await anInterest(uuidOf('uuid-exact-1'))
      await edit(found, change)
      expect(await dbSetUndecidedExactSentence(found)).toBe(false)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })

    it("writes in the caller's transaction, and goes back with it", async () => {
      const found = await anInterest(uuidOf('uuid-exact-1'))
      await expect(
        db.transaction(async (tx: DrizzleTransaction) => {
          expect(await dbSetUndecidedExactSentence(found, tx)).toBe(true)
          throw new Error('rolled back')
        }),
      ).rejects.toThrow('rolled back')
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })
  })

  describe('dbSetMatchingEntryExactSentence', () => {
    it.each<[boolean | null, boolean]>([
      [null, true],
      [null, false],
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ])('writes it from %s to %s', async (before, after) => {
      await anInterest(uuidOf('uuid-exact-1'), before)
      expect((await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-1'), after)).success).toBe(
        true,
      )
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBe(after)
    })

    it('reports an entry that is not there, and touches no other', async () => {
      await anInterest(uuidOf('uuid-exact-1'))
      const result = await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-gone'), true)
      expect(result.success).toBe(false)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })

    // A pause, the sentence and the words worked out for it stand beside the tick.
    it('writes nothing else of the row', async () => {
      await anInterest(uuidOf('uuid-exact-1'))
      await dbSetMatchingEntryActive(uuidOf('uuid-exact-1'), false)
      await db
        .update(matchingEntriesTable)
        .set({ keyWords: ['kongress', 'healing'], instructionVersion: 'gms176-1' })
        .where(eq(matchingEntriesTable.uuid, uuidOf('uuid-exact-1')))
      const before = (await rowOf(uuidOf('uuid-exact-1')))!

      await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-1'), true)
      const after = (await rowOf(uuidOf('uuid-exact-1')))!
      expect(after.exactSentence).toBe(true)
      expect({ ...after, exactSentence: null, updatedAt: before.updatedAt }).toEqual(before)
    })

    it.each([[true], [false]])(
      "moves the entry up in the member's list, also where it was %s already",
      async (value) => {
        await anInterest(uuidOf('uuid-exact-1'), value)
        const backdated = new Date('2024-01-01T00:00:00.000Z')
        await db
          .update(matchingEntriesTable)
          .set({ updatedAt: backdated })
          .where(eq(matchingEntriesTable.uuid, uuidOf('uuid-exact-1')))
        await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-1'), value)
        expect((await rowOf(uuidOf('uuid-exact-1')))!.updatedAt.getTime()).toBeGreaterThan(
          backdated.getTime(),
        )
      },
    )

    // KA-020 point 4: the member's "no" is the state a project link respects.
    it('keeps the project link away once taken off', async () => {
      const found = await anInterest(uuidOf('uuid-exact-1'), true)
      await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-1'), false)
      expect(await dbSetUndecidedExactSentence(found)).toBe(false)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBe(false)
    })

    it.each<[boolean, string, Partial<MatchingEntryContent>]>([
      [true, 'another sentence', { summary: 'Ich liebe Kongress Heilung' }],
      [false, 'another sentence', { summary: 'Ich liebe Kongress Heilung' }],
      [true, 'another kind', { matchingType: 'offer' }],
      [false, 'another kind', { matchingType: 'offer' }],
    ])('set to %s by hand, it falls back to never decided on %s', async (value, _what, change) => {
      await anInterest(uuidOf('uuid-exact-1'))
      await dbSetMatchingEntryExactSentence(uuidOf('uuid-exact-1'), value)
      const stored = (await rowOf(uuidOf('uuid-exact-1')))!
      expect((await edit(stored, change)).success).toBe(true)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })
  })

  describe('dbUpdateMatchingEntry and the "genau"', () => {
    it.each<[boolean, string, Partial<MatchingEntryContent>]>([
      [true, 'another sentence', { summary: 'Ich liebe Kongress Heilung' }],
      [false, 'another sentence', { summary: 'Ich liebe Kongress Heilung' }],
      [true, 'another kind', { matchingType: 'offer' }],
      [false, 'another kind', { matchingType: 'offer' }],
    ])('takes it from %s back to never decided on %s', async (decided, _what, change) => {
      const stored = await anInterest(uuidOf('uuid-exact-1'), decided)
      expect((await edit(stored, change)).success).toBe(true)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBeNull()
    })

    it.each<[string, Partial<MatchingEntryContent>]>([
      ['only the case of the sentence', { summary: SENTENCE.toUpperCase() }],
      ['only blanks around the sentence', { summary: `  ${SENTENCE} ` }],
      ['only the details', { details: 'Online, 1.-10. November' }],
      ['only the reach', { remote: false }],
      ['nothing', {}],
    ])('keeps it on %s', async (_what, change) => {
      const stored = await anInterest(uuidOf('uuid-exact-1'), true)
      expect((await edit(stored, change)).success).toBe(true)
      expect((await rowOf(uuidOf('uuid-exact-1')))!.exactSentence).toBe(true)
    })
  })
})

// The counts of the admin's start page. Every entry is written with its moment, and every
// moment is days away from one `now` -- far enough from the moments the counts start at that
// the seconds a test runs change nothing.
describe('the counts of the figures page', () => {
  const now = Date.now()
  const daysAgo = (days: number): Date => new Date(now - days * 24 * 60 * 60 * 1000)

  const write = async (
    uuid: Uuid,
    userId: number,
    matchingType: string,
    days: number,
    active = true,
  ) => {
    const written = await dbInsertMatchingEntry({
      uuid,
      userId,
      matchingType,
      summary: `Eintrag ${uuid}`,
      details: null,
      remote: false,
      active,
      createdAt: daysAgo(days),
    })
    if (!written.success) {
      throw written.error
    }
  }

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    const homeCom = await createCommunity(false)
    const bibi = await userFactoryDrizzle(bibiBloxberg, homeCom)
    const peter = await userFactoryDrizzle(peterLustig, homeCom)
    const raeuber = await userFactoryDrizzle(raeuberHotzenplotz, homeCom)
    const bob = await userFactoryDrizzle(bobBaumeister, homeCom)
    await dbUserUpdateField(bob.id, 'deletedAt', daysAgo(1))
    // Bibi: a love yesterday and an offer ten days ago, both live, and a need she paused.
    await write(uuidOf('figures-1'), bibi.id, 'interest', 1)
    await write(uuidOf('figures-2'), bibi.id, 'offer', 10)
    await write(uuidOf('figures-3'), bibi.id, 'need', 40, false)
    // Peter: a love long ago, live. Räuber: one need, paused -- his only entry.
    await write(uuidOf('figures-4'), peter.id, 'interest', 40)
    await write(uuidOf('figures-5'), raeuber.id, 'need', 2, false)
    // Bob wrote an offer yesterday and deleted his account since.
    await write(uuidOf('figures-6'), bob.id, 'offer', 1)
  })

  it('counts the entries written of each kind, once from each moment on', async () => {
    expect(await dbCountMatchingEntriesByType([daysAgo(5), daysAgo(20), null])).toEqual({
      interest: [1, 1, 2],
      offer: [1, 2, 2],
      need: [1, 1, 2],
    })
  })

  it('counts the live entries: not paused, of an account not deleted', async () => {
    // Bibi's love and offer, Peter's love.
    expect(await dbCountActiveMatchingEntries()).toBe(3)
  })

  it('counts each member with a live entry once', async () => {
    // Bibi and Peter; not Räuber, whose one entry is paused, nor Bob, who deleted his account.
    expect(await dbCountMembersWithActiveEntry()).toBe(2)
  })

  // Last: it takes entries away.
  it('leaves out a kind nobody wrote, and refuses to count without a moment', async () => {
    await dbDeleteMatchingEntryByUuid(uuidOf('figures-3'))
    await dbDeleteMatchingEntryByUuid(uuidOf('figures-5'))
    expect(await dbCountMatchingEntriesByType([null])).toEqual({ interest: [2], offer: [2] })
    await expect(dbCountMatchingEntriesByType([])).rejects.toThrow()
  })
})

// The same by calendar week, from Monday 7 September 2026: two loves and a need in its week -- one
// love at its very last moment --, nothing in the week after, an offer in the week of 21
// September, and a love in the week before the first.
describe('the counts of the figures page by week', () => {
  const from = new Date('2026-09-07T00:00:00.000Z')

  const write = async (uuid: Uuid, userId: number, matchingType: string, moment: string) => {
    const written = await dbInsertMatchingEntry({
      uuid,
      userId,
      matchingType,
      summary: `Eintrag ${uuid}`,
      details: null,
      remote: false,
      // A paused entry was written all the same.
      active: matchingType !== 'need',
      createdAt: new Date(moment),
    })
    if (!written.success) {
      throw written.error
    }
  }

  beforeAll(async () => {
    await dbDeleteAllRowsExceptMigrations()
    const homeCom = await createCommunity(false)
    const bibi = await userFactoryDrizzle(bibiBloxberg, homeCom)
    const peter = await userFactoryDrizzle(peterLustig, homeCom)
    await write(uuidOf('weeks-1'), bibi.id, 'interest', '2026-09-08T12:00:00.000Z')
    await write(uuidOf('weeks-2'), peter.id, 'interest', '2026-09-13T23:59:59.999Z')
    await write(uuidOf('weeks-3'), peter.id, 'need', '2026-09-09T12:00:00.000Z')
    await write(uuidOf('weeks-4'), bibi.id, 'offer', '2026-09-22T12:00:00.000Z')
    await write(uuidOf('weeks-5'), bibi.id, 'interest', '2026-09-04T12:00:00.000Z')
  })

  it('counts the entries written of each kind in each week, a line for each kind and week that has one', async () => {
    expect(await dbCountMatchingEntriesByTypeByWeek(from)).toEqual([
      { matchingType: 'interest', weekStart: '2026-09-07', n: 2 },
      { matchingType: 'need', weekStart: '2026-09-07', n: 1 },
      { matchingType: 'offer', weekStart: '2026-09-21', n: 1 },
    ])
  })
})
