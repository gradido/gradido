import { RoleNames } from '@enum/RoleNames'
import { cleanDB, testEnvironment } from '@test/helpers'
import {
  AppDatabase,
  type CreationGroupSelect,
  dbInsertCreationGroup,
  dbInsertUserRoles,
  dbSelectUserCreationGroups,
  dbSelectUserRole,
  dbUpdateUserRoleSupportDuty,
} from 'database'
import { getLogger as originalGetLogger } from 'log4js'
import { parseModeratorScope } from './util/findContributions'
import { saveModeratorScope } from './util/moderatorCreationGroupScope'
import { saveUserCreationGroups } from './util/userCreationGroups'

// The writes that replace a whole creation-group list.

let db: AppDatabase

beforeAll(async () => {
  const testEnv = await testEnvironment(originalGetLogger('apollo'))
  db = testEnv.db
  await cleanDB()
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

async function makeGroup(tag: string): Promise<Pick<CreationGroupSelect, 'id' | 'tag' | 'name'>> {
  const result = await dbInsertCreationGroup({ tag, name: tag })
  if (!result.success) {
    throw result.error
  }
  return {
    id: result.value,
    tag,
    name: tag,
  }
}

const makeModerator = (userId: number): Promise<void> =>
  dbInsertUserRoles([{ userId, role: RoleNames.MODERATOR }])

describe("a user's personal creation-group list", () => {
  // ⚠️ Without collapsing this does not merely store a duplicate -- it puts two rows with the
  // same (user_id, creation_group_id) into one insert, and uniq_user_creation_group answers
  // with a raw driver error. In front of the member, for something the code should have
  // collapsed itself.
  it('collapses a group given twice instead of failing on the unique index', async () => {
    const brassband = await makeGroup('brassband')
    const choir = await makeGroup('choir')

    const saved = await saveUserCreationGroups(7001, [brassband.id, brassband.id, choir.id])

    expect(saved.map((group) => group.tag)).toEqual(['brassband', 'choir'])
    expect(await dbSelectUserCreationGroups(7001)).toHaveLength(2)
  })

  // The lowest sort order is the member's main group, so which place wins is not cosmetic: it
  // decides what the submission field pre-fills.
  it('keeps the first place and the order it was given in', async () => {
    const first = await makeGroup('firstwins')
    const second = await makeGroup('secondgroup')

    const saved = await saveUserCreationGroups(7002, [second.id, first.id, second.id])

    expect(saved.map((group) => group.tag)).toEqual(['secondgroup', 'firstwins'])
  })

  it('refuses a group that does not exist, and keeps the list', async () => {
    const kept = await makeGroup('keptgroup')
    await saveUserCreationGroups(7005, [kept.id])

    await expect(saveUserCreationGroups(7005, [kept.id, kept.id + 1000])).rejects.toThrow(
      'Unknown creation group(s)',
    )
    expect((await dbSelectUserCreationGroups(7005)).map(({ id }) => id)).toEqual([kept.id])
  })

  it('replaces the previous list rather than adding to it', async () => {
    const oldOne = await makeGroup('oldone')
    const newOne = await makeGroup('newone')
    await saveUserCreationGroups(7003, [oldOne.id])

    const saved = await saveUserCreationGroups(7003, [newOne.id])

    expect(saved.map((group) => group.tag)).toEqual(['newone'])
    expect(await dbSelectUserCreationGroups(7003)).toHaveLength(1)
  })

  it('empties the list when given nothing', async () => {
    const cleared = await makeGroup('tobecleared')
    await saveUserCreationGroups(7004, [cleared.id])

    expect(await saveUserCreationGroups(7004, [])).toEqual([])
    expect(await dbSelectUserCreationGroups(7004)).toHaveLength(0)
  })
})

describe("a moderator's visibility scope", () => {
  // Harmless to the predicate, but the scope is stored as written: the admin would list the
  // same group twice, for good, and nobody would know why.
  it('stores one entry when two spellings mean the same group', async () => {
    await makeGroup('scopefold')
    await makeModerator(7101)

    const stored = await saveModeratorScope(7101, ['scopefold', 'ScopeFold'])

    expect(stored).toEqual(['scopefold'])
    const role = await dbSelectUserRole(7101)
    expect(parseModeratorScope(role?.visibleCreationGroups ?? null)).toEqual(['scopefold'])
  })

  // The sentinels are values, not group names, and must survive the folding untouched.
  it('keeps the reserved values alongside a folded group', async () => {
    await makeGroup('withsentinel')
    await makeModerator(7102)

    const stored = await saveModeratorScope(7102, ['WithSentinel', '*untagged', 'withsentinel'])

    expect(stored).toEqual(['withsentinel', '*untagged'])
  })

  // ⚠️ Stored in the canonical spelling, not as typed: the scope predicate and the rename
  // both compare these strings exactly, so a scope holding "ScopeFold" would match nothing.
  it('stores the canonical spelling, not the one that was typed', async () => {
    await makeGroup('canonical')
    await makeModerator(7103)

    expect(await saveModeratorScope(7103, ['CANONICAL'])).toEqual(['canonical'])
  })

  // An accent makes another tag (creationGroupTagKey): "Alesund" is not the group "Ålesund".
  it('refuses a spelling that differs in its accents', async () => {
    await makeGroup('Ålesund')
    await makeModerator(7104)

    await expect(saveModeratorScope(7104, ['Alesund'])).rejects.toThrow('Unknown creation group(s)')
    expect(await saveModeratorScope(7104, ['ålesund'])).toEqual(['Ålesund'])
  })

  // Support-Anfragen K6: the tick "may handle support requests" lives on the row the scope is
  // saved on; saving the scope writes its own column only, so a tick set before stays.
  it('keeps the tick when the scope is saved', async () => {
    await makeModerator(7105)
    expect(await dbUpdateUserRoleSupportDuty(7105, true)).toEqual({ success: true })

    await saveModeratorScope(7105, ['*untagged'])

    const row = await dbSelectUserRole(7105)
    expect(row?.visibleCreationGroups).toBe('["*untagged"]')
    expect(row?.supportDuty).toBe(true)
  })
})
