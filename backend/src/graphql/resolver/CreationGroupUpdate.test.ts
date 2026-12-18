import { RoleNames } from '@enum/RoleNames'
import { cleanDB, testEnvironment } from '@test/helpers'
import {
  AppDatabase,
  CREATION_GROUPS_CHANGED_CHANNEL,
  type CreationGroupSelect,
  dbInsertCreationGroup,
  dbInsertUserRoles,
  dbSelectCreationGroupById,
  dbSelectCreationGroupByTag,
  dbSelectUserRole,
} from 'database'
import { getLogger as originalGetLogger } from 'log4js'
import { CreationGroupResolver } from './CreationGroupResolver'
import { parseModeratorScope } from './util/findContributions'

// Group functions: editing a canonical creation group. Contributions and personal
// user tag lists reference the numeric id, so a rename leaves them intact; the moderator
// visibility scope stores the tag as a string and must be migrated in lock-step.
// Deleting is intentionally not offered.

let db: AppDatabase
const resolver = new CreationGroupResolver()

beforeAll(async () => {
  const testEnv = await testEnvironment(originalGetLogger('apollo'))
  db = testEnv.db
  await cleanDB()
})

afterAll(async () => {
  await cleanDB()
  await db.destroy()
})

const reload = async (id: number) => {
  const group = await dbSelectCreationGroupById(id)
  if (!group) {
    throw new Error(`creation group ${id} not found`)
  }
  return group
}

async function makeTag(
  tag: string,
  name: string | null,
): Promise<Pick<CreationGroupSelect, 'id' | 'tag' | 'name'>> {
  const result = await dbInsertCreationGroup({ tag, name })
  if (!result.success) {
    throw result.error
  }
  return {
    id: result.value,
    tag,
    name: name,
  }
}

const makeModerator = (userId: number, scope: string[]): Promise<void> =>
  dbInsertUserRoles([
    { userId, role: RoleNames.MODERATOR, visibleCreationGroups: JSON.stringify(scope) },
  ])

describe('editCreationGroup', () => {
  it('changes only the display name, leaving the slug untouched', async () => {
    const tag = await makeTag('gardening', 'Gardening')
    await resolver.editCreationGroup(tag.id, null, 'Community Garden')
    const reloaded = await reload(tag.id)
    expect(reloaded.tag).toBe('gardening')
    expect(reloaded.name).toBe('Community Garden')
  })

  it('renames the slug and migrates it through moderator scopes, leaving other entries alone', async () => {
    const tag = await makeTag('oldbrigade', 'Brigade')
    await makeModerator(900001, ['oldbrigade', 'music', '*untagged'])
    await makeModerator(900002, ['music'])

    // A leading '#' is stripped, so '#newbrigade' is stored canonically as 'newbrigade'.
    await resolver.editCreationGroup(tag.id, '#newbrigade', null)

    const reloaded = await reload(tag.id)
    expect(reloaded.tag).toBe('newbrigade')

    const scoped = await dbSelectUserRole(900001)
    expect(parseModeratorScope(scoped?.visibleCreationGroups ?? null)).toEqual([
      'newbrigade',
      'music',
      '*untagged',
    ])

    const untouched = await dbSelectUserRole(900002)
    expect(parseModeratorScope(untouched?.visibleCreationGroups ?? null)).toEqual(['music'])
  })

  // The edit runs in a transaction, so the cached list is forgotten by the resolver itself.
  it('shows the new slug and name in the list of all groups at once', async () => {
    const tag = await makeTag('cached', 'Cached')
    // the cache keeps the groups only once Redis has confirmed the subscription
    await db.subscribe(CREATION_GROUPS_CHANGED_CHANNEL, () => undefined)
    await resolver.creationGroups()
    await resolver.creationGroups()

    await resolver.editCreationGroup(tag.id, 'cached-renamed', 'Renamed')

    const listed = (await resolver.creationGroups()).find(({ id }) => id === tag.id)
    expect(listed).toMatchObject({ tag: 'cached-renamed', name: 'Renamed' })
  })

  it('rejects a slug rename that collides with an existing tag', async () => {
    await makeTag('collide-a', null)
    const b = await makeTag('collide-b', null)
    await expect(resolver.editCreationGroup(b.id, 'collide-a')).rejects.toThrow()
  })

  it('rejects an invalid slug (inner whitespace)', async () => {
    const tag = await makeTag('valid-slug', null)
    await expect(resolver.editCreationGroup(tag.id, 'has space')).rejects.toThrow()
  })

  // ⚠️ The rename and the scope migration now share one transaction, and they have to:
  // the scope predicate compares the tag EXACTLY, so a scope left on the old spelling
  // matches nothing -- an affected moderator sees an empty list and every action on their
  // own contributions refused, with nothing on screen to say why. And repeating the edit
  // cannot repair it: a second call with the same tag stops at the "unchanged" check, so the
  // scopes are never revisited. This test states the property the transaction protects.
  it('leaves no moderator scope behind on the old slug', async () => {
    const tag = await makeTag('lockstep', 'Lockstep')
    await makeModerator(9101, ['lockstep'])
    await makeModerator(9102, ['lockstep', '*untagged'])
    await makeModerator(9103, ['somethingelse'])

    await resolver.editCreationGroup(tag.id, 'lockstep-renamed', null)

    const scopes = await Promise.all(
      [9101, 9102, 9103].map(async (userId) =>
        parseModeratorScope((await dbSelectUserRole(userId))?.visibleCreationGroups ?? null),
      ),
    )
    expect(scopes[0]).toEqual(['lockstep-renamed'])
    expect(scopes[1]).toEqual(['lockstep-renamed', '*untagged'])
    // Untouched, and worth asserting: the lookup uses LIKE and cannot help over-matching on
    // a text column, so what keeps a neighbouring scope safe is the exact comparison after.
    expect(scopes[2]).toEqual(['somethingelse'])
  })

  it('throws when the group does not exist', async () => {
    await expect(resolver.editCreationGroup(987654, null, 'x')).rejects.toThrow()
  })
})

describe('creation groups with capitals and accented letters', () => {
  // The tables are utf8mb4, so German and Scandinavian umlauts must survive a round trip
  // through the database byte for byte, capitals included.
  const CASES = ['Grünwald-Süd', 'Straßenfest', 'Ålesund', 'Nørrebro', 'Æblegård', 'THW']

  it('stores and returns them unchanged', async () => {
    for (const tag of CASES) {
      const created = await resolver.addCreationGroup(tag, `Gruppe ${tag}`)
      expect(created.tag).toBe(tag)

      const reloaded = await reload(created.id)
      expect(reloaded.tag).toBe(tag)
      expect(reloaded.name).toBe(`Gruppe ${tag}`)
    }
  })

  it('renames to an accented slug without losing characters', async () => {
    const tag = await makeTag('plain-slug', 'Plain')
    await resolver.editCreationGroup(tag.id, 'Öffentlichkeitsarbeit', null)
    const reloaded = await reload(tag.id)
    expect(reloaded.tag).toBe('Öffentlichkeitsarbeit')
  })

  // ⚠️ A group must not clash with ITSELF. The lookup goes by tag_key, which ignores case,
  // so searching for a new capitalisation returns the very group being renamed. Without an
  // id check that reads as "already exists" -- which made every cosmetic respelling
  // impossible, and blocked the one way to reach memos carrying a misspelling: rename the
  // group onto it, adopt, rename back.
  describe('respelling a group as itself', () => {
    it('allows dropping an umlaut from its own slug', async () => {
      const tag = await makeTag('Mönchengladbach', 'Mönchengladbach')
      await resolver.editCreationGroup(tag.id, 'Monchengladbach', null)
      const reloaded = await reload(tag.id)
      expect(reloaded.tag).toBe('Monchengladbach')
    })

    it('allows changing only the capitalisation', async () => {
      const tag = await makeTag('feuerwache', 'Feuerwache')
      await resolver.editCreationGroup(tag.id, 'Feuerwache', null)
      const reloaded = await reload(tag.id)
      expect(reloaded.tag).toBe('Feuerwache')
    })

    // The round trip is the point: rename onto the misspelling, adopt, rename back.
    it('survives being renamed there and back', async () => {
      const tag = await makeTag('Grünwald', 'Grünwald')
      await resolver.editCreationGroup(tag.id, 'Grunwald', null)
      await resolver.editCreationGroup(tag.id, 'Grünwald', null)
      const reloaded = await reload(tag.id)
      expect(reloaded.tag).toBe('Grünwald')
    })

    // The guard that must stay: a DIFFERENT group already holding that spelling still wins.
    it('still refuses a slug another group already holds', async () => {
      const mine = await makeTag('kantine', 'Kantine')
      await makeTag('Werkstatt', 'Werkstatt')
      await expect(resolver.editCreationGroup(mine.id, 'werkstatt', null)).rejects.toThrow(
        'Creation group already exists',
      )
      const reloaded = await reload(mine.id)
      expect(reloaded.tag).toBe('kantine')
    })
  })
})

// The moderator scope and the group filter both read '*all' and '*untagged' as reserved
// words meaning "everything" and "no group". A real group carrying such a slug would
// quietly take over that meaning, so '*' is refused at the door — on creating and on
// renaming, since either way in would be enough.
describe('reserved slugs', () => {
  const RESERVED = ['*untagged', '*all', '*anything']

  it('refuses to create a group whose slug starts with "*"', async () => {
    for (const tag of RESERVED) {
      await expect(resolver.addCreationGroup(tag, 'Reserved')).rejects.toThrow(
        'Invalid creation group',
      )
      expect(await dbSelectCreationGroupByTag(tag)).toBeNull()
    }
  })

  it('refuses to rename an existing group onto such a slug', async () => {
    const tag = await makeTag('ordinary', 'Ordinary')
    for (const reserved of RESERVED) {
      await expect(resolver.editCreationGroup(tag.id, reserved, null)).rejects.toThrow(
        'Invalid creation group',
      )
    }
    const reloaded = await reload(tag.id)
    expect(reloaded.tag).toBe('ordinary')
  })

  it('still accepts a slug that merely contains "*" somewhere else', async () => {
    const created = await resolver.addCreationGroup('a*b', 'Odd but harmless')
    expect(created.tag).toBe('a*b')
  })
})

describe('addCreationGroup', () => {
  it('refuses a tag that is taken, also in other case, and leaves the group as it was', async () => {
    const taken = await makeTag('Löschzug', 'Löschzug')
    for (const spelling of ['Löschzug', 'LÖSCHZUG']) {
      await expect(resolver.addCreationGroup(spelling, 'Duplicate')).rejects.toThrow(
        'Creation group already exists',
      )
    }
    expect((await reload(taken.id)).name).toBe('Löschzug')
  })

  it('answers the new group as never looked at for legacy hashtags', async () => {
    const created = await resolver.addCreationGroup('#neuegruppe', '  Neue Gruppe  ')
    expect(created).toMatchObject({
      tag: 'neuegruppe',
      name: 'Neue Gruppe',
      hashtagsAdoptedAt: null,
      hashtagsAdoptedCount: null,
    })
    expect((await reload(created.id)).tag).toBe('neuegruppe')
  })
})
