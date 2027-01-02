// AI-GENERATED — not an architecture reference
import { asc, eq, inArray } from 'drizzle-orm'
import { CachedValue, creationGroupTagKey, Result } from 'shared'
import { AppDatabase, DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { DBDuplicateEntryError, DBInsertFailed, isDuplicateEntry } from '../errorTypes'
import {
  CreationGroupInsert,
  CreationGroupSelect,
  creationGroupsTable,
  UserCreationGroupInsert,
  userCreationGroupsTable,
} from '../schemas/drizzle.schema'

export type CreationGroupWithoutDates = Omit<
  CreationGroupSelect,
  'createdAt' | 'updatedAt' | 'tagKey'
>

/** Announces a change of the creation groups, see `AppDatabase.publish()`. */
export const CREATION_GROUPS_CHANGED_CHANNEL = 'creation_groups_changed'

const creationGroupsCache = new CachedValue(
  async () => {
    const list = await dbSelectCreationGroups()
    return { list, byId: new Map(list.map((group) => [group.id, group])) }
  },
  // a getter, because AppDatabase and the queries import each other
  { shared: { channel: CREATION_GROUPS_CHANGED_CHANNEL, pubSub: () => AppDatabase.getInstance() } },
)

/**
 * Every group of the community, in no particular order (the clients sort by what they show), cached. Invalidated by dbInsertCreationGroup and
 * dbUpdateCreationGroup, in any process; a write that bypasses both is seen once the cache has
 * timed out (DEFAULT_CACHE_TIMEOUT_MS). All callers share the list and its rows: do not change them.
 */
export async function getCreationGroups(): Promise<CreationGroupSelect[]> {
  return (await creationGroupsCache.get()).list
}

/**
 * The group with this row number, from the cache. A group the cache does not know is asked of the
 * database: added in another process whose announcement got lost. A known one is never stale in
 * what identifies it, as ids do not change and groups are not deleted.
 */
export async function findCreationGroupById(id: number): Promise<CreationGroupSelect | null> {
  return (await creationGroupsCache.get()).byId.get(id) ?? dbSelectCreationGroupById(id)
}

/** The groups with these row numbers, in no particular order. Only those the cache lacks are asked. */
export async function findCreationGroupsByIds(ids: number[]): Promise<CreationGroupSelect[]> {
  const { byId } = await creationGroupsCache.get()
  const found = ids.flatMap((id) => byId.get(id) ?? [])
  const missing = ids.filter((id) => !byId.has(id))
  return missing.length === 0 ? found : [...found, ...(await dbSelectCreationGroupsByIds(missing))]
}

/** For whoever called dbUpdateCreationGroup in a transaction: to be called once it is committed. */
export function invalidateCreationGroups(): void {
  creationGroupsCache.invalidateEverywhere()
}

/**
 * The group whose tag is the same as this one by creationGroupTagKey (case does not count, accents
 * do), from the database. For whoever writes and must not decide on a stale copy.
 */
export async function dbSelectCreationGroupByTag(tag: string): Promise<CreationGroupSelect | null> {
  const [group] = await drizzleDb()
    .select()
    .from(creationGroupsTable)
    .where(eq(creationGroupsTable.tagKey, creationGroupTagKey(tag)))
    .limit(1)
  return group ?? null
}

/** The groups whose tags are the same as these by creationGroupTagKey, from the database. */
export async function dbSelectCreationGroupsByTags(tags: string[]): Promise<CreationGroupSelect[]> {
  return drizzleDb()
    .select()
    .from(creationGroupsTable)
    .where(inArray(creationGroupsTable.tagKey, tags.map(creationGroupTagKey)))
}

/** Every group of the community, as in the database right now, bypassing the cache. */
export async function dbSelectCreationGroups(): Promise<CreationGroupSelect[]> {
  return drizzleDb().select().from(creationGroupsTable)
}

export async function dbSelectCreationGroupById(id: number): Promise<CreationGroupSelect | null> {
  const [group] = await drizzleDb()
    .select()
    .from(creationGroupsTable)
    .where(eq(creationGroupsTable.id, id))
    .limit(1)
  return group ?? null
}

async function dbSelectCreationGroupsByIds(ids: number[]): Promise<CreationGroupSelect[]> {
  return drizzleDb().select().from(creationGroupsTable).where(inArray(creationGroupsTable.id, ids))
}

/**
 * Adds a group and answers its row number. A tag already taken by creationGroupTagKey (case does not
 * count, accents do) is a DBDuplicateEntryError.
 */
export async function dbInsertCreationGroup(
  values: Omit<CreationGroupInsert, 'tagKey'>,
): Promise<Result<number, DBInsertFailed<CreationGroupInsert> | DBDuplicateEntryError>> {
  const row = { ...values, tagKey: creationGroupTagKey(values.tag) }
  try {
    const [result] = await drizzleDb().insert(creationGroupsTable).values(row)
    if (result && result.affectedRows === 1) {
      creationGroupsCache.invalidateEverywhere()
      return { success: true, value: result.insertId }
    }
    return {
      success: false,
      error: new DBInsertFailed<CreationGroupInsert>('creation_groups', row),
    }
  } catch (error) {
    if (isDuplicateEntry(error)) {
      return {
        success: false,
        error: new DBDuplicateEntryError('creation_groups', 'tag', values.tag),
      }
    }
    throw error
  }
}

/**
 * Changes the given columns of one group. Nothing given writes nothing.
 * With `tx` the cache is left alone, as a read before the commit would cache the old row again:
 * the caller calls invalidateCreationGroups() after the commit.
 */
export async function dbUpdateCreationGroup(
  id: number,
  values: Pick<Partial<CreationGroupInsert>, 'tag' | 'name'>,
  tx?: DrizzleTransaction,
): Promise<void> {
  if (Object.keys(values).length === 0) {
    return
  }
  await (tx ?? drizzleDb())
    .update(creationGroupsTable)
    .set(values.tag === undefined ? values : { ...values, tagKey: creationGroupTagKey(values.tag) })
    .where(eq(creationGroupsTable.id, id))
  if (!tx) {
    creationGroupsCache.invalidateEverywhere()
  }
}

/** A member's personal list, as the group rows, in list order (the first is the main group). */
export async function dbSelectUserCreationGroups(userId: number): Promise<CreationGroupSelect[]> {
  const rows = await drizzleDb()
    .select({ group: creationGroupsTable })
    .from(userCreationGroupsTable)
    .innerJoin(
      creationGroupsTable,
      eq(creationGroupsTable.id, userCreationGroupsTable.creationGroupId),
    )
    .where(eq(userCreationGroupsTable.userId, userId))
    .orderBy(asc(userCreationGroupsTable.sortOrder), asc(userCreationGroupsTable.id))
  return rows.map(({ group }) => group)
}

/**
 * Replaces a member's personal list with these groups, in this order. One transaction: the
 * delete alone is destructive, and two calls arriving together must not interleave.
 * The ids must be distinct (uniq_user_creation_group).
 */
export async function dbReplaceUserCreationGroups(
  userId: number,
  creationGroupIds: number[],
): Promise<void> {
  await drizzleDb().transaction(async (tx) => {
    await tx.delete(userCreationGroupsTable).where(eq(userCreationGroupsTable.userId, userId))
    if (creationGroupIds.length > 0) {
      await tx.insert(userCreationGroupsTable).values(
        creationGroupIds.map((creationGroupId, sortOrder) => ({
          userId,
          creationGroupId,
          sortOrder,
        })),
      )
    }
  })
}

/** Many groups in one statement, for the seed. */
export async function dbInsertCreationGroups(
  rows: Omit<CreationGroupInsert, 'tagKey'>[],
): Promise<void> {
  if (rows.length === 0) {
    return
  }
  await drizzleDb()
    .insert(creationGroupsTable)
    .values(rows.map((row) => ({ ...row, tagKey: creationGroupTagKey(row.tag) })))
  creationGroupsCache.invalidateEverywhere()
}

/** Many entries of the members' personal lists in one statement, for the seed. */
export async function dbInsertUserCreationGroups(rows: UserCreationGroupInsert[]): Promise<void> {
  if (rows.length === 0) {
    return
  }
  await drizzleDb().insert(userCreationGroupsTable).values(rows)
}
