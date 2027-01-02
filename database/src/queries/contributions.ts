// AI-GENERATED — not an architecture reference
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  getColumns,
  gt,
  inArray,
  isNull,
  like,
  lte,
  notExists,
  or,
  SQL,
  sql,
} from 'drizzle-orm'
import { MySql2Database } from 'drizzle-orm/mysql2'
import { creationGroupTagKey, Order } from 'shared'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import { DbContribution, DbContributionMessage } from '../data'
import { ContributionType } from '../enum/ContributionType'
import {
  ContributionsInsert,
  ContributionsSelect,
  contributionCreationGroupsTable,
  contributionImagesTable,
  contributionMessagesTable,
  contributionsTable,
  creationGroupsTable,
  NO_MESSAGE,
  userContactsTable,
  usersTable,
} from '../schemas/drizzle.schema'
import { SupportTicketHandledGroups, SupportTicketScope } from './supportTickets'

/**
 * The link to files of these contributions, and what their pictures and those of these messages of
 * their threads are named by -- what to fetch each by and its size, never the picture: a row for
 * each picture, one without for a contribution that has none. In one query for a whole page of a
 * list.
 */
export async function dbSelectContributionAttachments(
  contributionIds: number[],
  contributionMessageIds: number[],
) {
  if (contributionIds.length === 0) {
    return []
  }
  return drizzleDb()
    .select({
      contributionId: contributionsTable.id,
      fileLink: contributionsTable.fileLink,
      contributionMessageId: contributionImagesTable.contributionMessageId,
      image: {
        imageUuid: contributionImagesTable.imageUuid,
        width: contributionImagesTable.width,
        height: contributionImagesTable.height,
      },
    })
    .from(contributionsTable)
    .leftJoin(
      contributionImagesTable,
      and(
        eq(contributionImagesTable.contributionId, contributionsTable.id),
        inArray(contributionImagesTable.contributionMessageId, [
          NO_MESSAGE,
          ...contributionMessageIds,
        ]),
      ),
    )
    .where(inArray(contributionsTable.id, contributionIds))
}

/**
 * How many contributions this member has filed THEMSELVES (type USER).
 *
 * Deleted rows count on purpose (no `deleted_at` filter): a contribution the member later
 * removed was still a manual creation, and ES-011 asks whether the member has ever found
 * the regular path — not whether something is still standing.
 */
export async function dbCountUserTypedContributionsByUserId(userId: number): Promise<number> {
  const rows = await drizzleDb()
    .select({ n: count() })
    .from(contributionsTable)
    .where(
      and(
        eq(contributionsTable.userId, userId),
        eq(contributionsTable.type, ContributionType.USER),
      ),
    )
  return rows[0]?.n ?? 0
}

/** The slice of a contribution the first-creation window shows: the sentence and its tick. */
export interface FirstCreationEntryRow {
  id: number
  memo: string
  confirmedAt: Date | null
  deletedAt: Date | null
  status: string
}

/**
 * The contributions of one member's first creation -- the rows marked `first_creation` --
 * in the order they were filed, which is the order the member wrote them. Deleted rows
 * come back too, with their `deletedAt` set, so the caller decides what a tick means for a
 * row moderation removed. The index on (user_id, created_at) keeps this to the member's
 * own rows.
 */
export async function dbSelectFirstCreationEntriesByUserId(
  userId: number,
): Promise<FirstCreationEntryRow[]> {
  return drizzleDb()
    .select({
      id: contributionsTable.id,
      memo: contributionsTable.memo,
      confirmedAt: contributionsTable.confirmedAt,
      deletedAt: contributionsTable.deletedAt,
      status: contributionsTable.status,
    })
    .from(contributionsTable)
    .where(and(eq(contributionsTable.userId, userId), eq(contributionsTable.firstCreation, true)))
    .orderBy(contributionsTable.id)
}

/**
 * Takes the mark off a member's first-creation bundle: the function test (ES-014) reopens
 * the window, and the bundle it files next is the one the window shows from then on. The
 * rows stay what they are -- booked or open contributions; only the window forgets them.
 * Plain `void`: no mark to take off is a valid outcome, not a failure.
 */
export async function dbUnmarkFirstCreationContributions(userId: number): Promise<void> {
  await drizzleDb()
    .update(contributionsTable)
    .set({ firstCreation: false })
    .where(and(eq(contributionsTable.userId, userId), eq(contributionsTable.firstCreation, true)))
}

/**
 * Whose contribution this is -- `null` when there is no such row.
 *
 * ⛔ The one thing a member-facing reader of a contribution's thread needs, and it exists
 * because that reader had nothing: `listContributionMessages` took a contribution id and
 * filtered by it alone, so any signed-in member could read any contribution's dialogue by
 * counting up from one.
 *
 * ⚠️ Deleted rows answer with their owner, deliberately: a member who removed a
 * contribution still owns its thread, and the endpoint showed it to them before this. The
 * guard is about WHOSE it is, nothing else.
 */
export async function dbSelectContributionUserId(contributionId: number): Promise<number | null> {
  const rows = await drizzleDb()
    .select({ userId: contributionsTable.userId })
    .from(contributionsTable)
    .where(eq(contributionsTable.id, contributionId))
  return rows[0]?.userId ?? null
}

// One statement for all the rows it is given. Returns their ids, in the order of the rows.
export async function dbInsertContributions(
  contributions: ContributionsInsert[],
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number[]> {
  if (contributions.length === 0) {
    return []
  }
  const inserted = await tx.insert(contributionsTable).values(contributions).$returningId()
  return inserted.map(({ id }) => id)
}

/** Null where there is none, or it is deleted. */
export async function dbFindContributionById(id: number): Promise<ContributionsSelect | null> {
  const [row] = await drizzleDb()
    .select()
    .from(contributionsTable)
    .where(and(eq(contributionsTable.id, id), isNull(contributionsTable.deletedAt)))
  return row ?? null
}

/**
 * The contribution as it stands, its row held under a write lock for the rest of the caller's
 * transaction: what is decided on it still holds when the change is written. `null` where there is
 * none, or it is deleted.
 *
 * The FIRST statement of its transaction: a plain read before it would fix the transaction's view
 * (REPEATABLE READ), and what the wait for the lock let through would stay unseen.
 */
export async function dbLockContribution(
  id: number,
  tx: DrizzleTransaction,
): Promise<ContributionsSelect | null> {
  const [row] = await tx
    .select()
    .from(contributionsTable)
    .where(and(eq(contributionsTable.id, id), isNull(contributionsTable.deletedAt)))
    .for('update')
  return row ?? null
}

/** Writes these columns of one contribution. */
export async function dbUpdateContribution(
  id: number,
  values: Partial<ContributionsInsert>,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<void> {
  await tx.update(contributionsTable).set(values).where(eq(contributionsTable.id, id))
}

/** What a list of contributions is narrowed to. What is left out narrows nothing. */
export interface ContributionFilter {
  id?: number
  userId?: number | null
  /** in one of these states; an empty list narrows nothing */
  statuses?: string[] | null
  /** the memo contains this */
  memo?: string
  /** each of them in the memo, or in the name, username or address of a member not deleted */
  words?: string[]
  /** of this group by its id, of some group, of none, or of those a moderator handles */
  group?: number | 'GROUPED' | 'UNGROUPED' | SupportTicketHandledGroups | null
  /** the groups a moderator sees; one of no tag and no "untagged" narrows nothing */
  scope?: SupportTicketScope
  /** none that waits for a resubmission after this moment */
  hideResubmissionsAfter?: Date | null
  /** only those that wait for a resubmission after this moment */
  onlyResubmissionsAfter?: Date | null
  /** filed or decided since then, whichever is later */
  filedOrDecidedSince?: Date
  withDeleted?: boolean
}

/** The links of a contribution to groups, a subquery for `exists`. */
const creationGroupLinks = (condition?: SQL) =>
  drizzleDb()
    .select({ id: contributionCreationGroupsTable.id })
    .from(contributionCreationGroupsTable)
    .where(
      and(eq(contributionCreationGroupsTable.contributionId, contributionsTable.id), condition),
    )

function inFilterGroup(group: ContributionFilter['group']): SQL | undefined {
  if (!group) {
    return undefined
  }
  if (group === 'GROUPED') {
    return exists(creationGroupLinks())
  }
  if (group === 'UNGROUPED') {
    return notExists(creationGroupLinks())
  }
  if (typeof group === 'number') {
    return exists(creationGroupLinks(eq(contributionCreationGroupsTable.creationGroupId, group)))
  }
  if (group.off) {
    return sql`false`
  }
  return or(
    group.groupIds.length > 0
      ? exists(
          creationGroupLinks(
            inArray(contributionCreationGroupsTable.creationGroupId, group.groupIds),
          ),
        )
      : undefined,
    group.untagged ? notExists(creationGroupLinks()) : undefined,
  )
}

function inScope({ tags, seesAllCreationGroups, seesUntagged }: SupportTicketScope) {
  if (seesAllCreationGroups) {
    return undefined
  }
  return or(
    tags.length > 0
      ? exists(
          creationGroupLinks(
            inArray(
              contributionCreationGroupsTable.creationGroupId,
              drizzleDb()
                .select({ id: creationGroupsTable.id })
                .from(creationGroupsTable)
                .where(inArray(creationGroupsTable.tagKey, tags.map(creationGroupTagKey))),
            ),
          ),
        )
      : undefined,
    seesUntagged ? notExists(creationGroupLinks()) : undefined,
  )
}

function contributionHasWord(word: string) {
  const pattern = `%${word}%`
  return or(
    like(contributionsTable.memo, pattern),
    exists(
      drizzleDb()
        .select({ id: usersTable.id })
        .from(usersTable)
        .leftJoin(
          userContactsTable,
          and(eq(userContactsTable.id, usersTable.emailId), isNull(userContactsTable.deletedAt)),
        )
        .where(
          and(
            eq(usersTable.id, contributionsTable.userId),
            isNull(usersTable.deletedAt),
            or(
              like(usersTable.firstName, pattern),
              like(usersTable.lastName, pattern),
              like(usersTable.alias, pattern),
              like(userContactsTable.email, pattern),
            ),
          ),
        ),
    ),
  )
}

// One condition for the lists, their counts and the check of a single contribution: what somebody
// sees and what they reach cannot differ.
function contributionsWhere(filter: ContributionFilter): SQL | undefined {
  const { createdAt, confirmedAt, deniedAt, resubmissionAt } = contributionsTable
  return and(
    filter.withDeleted ? undefined : isNull(contributionsTable.deletedAt),
    filter.id === undefined ? undefined : eq(contributionsTable.id, filter.id),
    filter.userId ? eq(contributionsTable.userId, filter.userId) : undefined,
    filter.statuses?.length ? inArray(contributionsTable.status, filter.statuses) : undefined,
    filter.memo ? like(contributionsTable.memo, `%${filter.memo}%`) : undefined,
    ...(filter.words ?? []).map(contributionHasWord),
    inFilterGroup(filter.group),
    filter.scope ? inScope(filter.scope) : undefined,
    filter.hideResubmissionsAfter
      ? or(isNull(resubmissionAt), lte(resubmissionAt, filter.hideResubmissionsAfter))
      : undefined,
    filter.onlyResubmissionsAfter ? gt(resubmissionAt, filter.onlyResubmissionsAfter) : undefined,
    // GREATEST: a decision can be dated before the row was created, by a wrong clock or a migration
    filter.filedOrDecidedSince
      ? sql`greatest(${createdAt}, coalesce(${confirmedAt}, ${deniedAt}, ${createdAt})) >= ${sql.param(filter.filedOrDecidedSince, createdAt)}`
      : undefined,
  )
}

export async function dbCountContributions(
  filter: ContributionFilter,
  tx: DrizzleTransaction | MySql2Database = drizzleDb(),
): Promise<number> {
  const [row] = await tx
    .select({ count: count() })
    .from(contributionsTable)
    .where(contributionsWhere(filter))
  return row.count
}

const pageOrder = (order: Order) => {
  const direction = order === Order.ASC ? asc : desc
  return [direction(contributionsTable.createdAt), direction(contributionsTable.id)]
}

// A page and its count from one view of the data: what is filed or deleted in between is in both or
// in neither.
const pageWithCount = <Row>(
  filter: ContributionFilter,
  selectPage: (tx: DrizzleTransaction) => Promise<Row[]>,
): Promise<[Row[], number]> =>
  drizzleDb().transaction(
    async (tx) => [await selectPage(tx), await dbCountContributions(filter, tx)],
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )

/**
 * A page of the contributions the filter leaves, by the time they were filed, and how many there
 * are in all.
 */
export async function dbSelectContributionsPage(
  filter: ContributionFilter,
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[ContributionsSelect[], number]> {
  return pageWithCount(filter, (tx) =>
    tx
      .select()
      .from(contributionsTable)
      .where(contributionsWhere(filter))
      .orderBy(...pageOrder(order))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize),
  )
}

/**
 * dbSelectContributionsPage, each with its member and the address in force; `user` is null where
 * the member's account is deleted.
 */
export async function dbSelectContributionsPageWithUser(
  filter: ContributionFilter,
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[DbContribution[], number]> {
  const [rows, total] = await pageWithCount(filter, (tx) =>
    tx
      .select({
        contribution: getColumns(contributionsTable),
        user: usersTable,
        emailContact: userContactsTable,
      })
      .from(contributionsTable)
      .leftJoin(
        usersTable,
        and(eq(usersTable.id, contributionsTable.userId), isNull(usersTable.deletedAt)),
      )
      .leftJoin(
        userContactsTable,
        and(eq(userContactsTable.id, usersTable.emailId), isNull(userContactsTable.deletedAt)),
      )
      .where(contributionsWhere(filter))
      .orderBy(...pageOrder(order))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize),
  )
  const contributions = rows.map(({ contribution, user, emailContact }) => ({
    ...contribution,
    user: user && { ...user, emailContact: emailContact ?? undefined },
  }))
  return [contributions, total]
}

// The rows of the page alone, for the joins with their messages: a limit behind those joins would
// count messages.
const pageOfIds = (
  tx: DrizzleTransaction,
  filter: ContributionFilter,
  currentPage: number,
  pageSize: number,
  order: Order,
) =>
  tx
    .select({ id: contributionsTable.id })
    .from(contributionsTable)
    .where(contributionsWhere(filter))
    .orderBy(...pageOrder(order))
    .limit(pageSize)
    .offset((currentPage - 1) * pageSize)
    .as('page')

// One contribution for the rows the join made of it, one for each message, in the order of the rows.
function withMessages(
  rows: { contribution: DbContribution; message: DbContributionMessage | null }[],
): DbContribution[] {
  const contributions = new Map<number, DbContribution & { messages: DbContributionMessage[] }>()
  for (const { contribution, message } of rows) {
    const known = contributions.get(contribution.id) ?? { ...contribution, messages: [] }
    contributions.set(contribution.id, known)
    if (message) {
      known.messages.push(message)
    }
  }
  return [...contributions.values()]
}

/**
 * dbSelectContributionsPage, each with its messages and their authors, oldest first, for the
 * member's own list: deleted messages and deleted authors are among them.
 */
export async function dbSelectContributionsPageWithMessages(
  filter: ContributionFilter,
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[DbContribution[], number]> {
  const [rows, total] = await pageWithCount(filter, (tx) => {
    const page = pageOfIds(tx, filter, currentPage, pageSize, order)
    return tx
      .select({
        contribution: getColumns(contributionsTable),
        message: contributionMessagesTable,
        author: usersTable,
      })
      .from(contributionsTable)
      .innerJoin(page, eq(page.id, contributionsTable.id))
      .leftJoin(
        contributionMessagesTable,
        eq(contributionMessagesTable.contributionId, contributionsTable.id),
      )
      .leftJoin(usersTable, eq(usersTable.id, contributionMessagesTable.userId))
      .orderBy(
        ...pageOrder(order),
        asc(contributionMessagesTable.createdAt),
        asc(contributionMessagesTable.id),
      )
  })
  const contributions = withMessages(
    rows.map(({ contribution, message, author }) => ({
      contribution,
      message: message && { ...message, user: author },
    })),
  )
  return [contributions, total]
}

/**
 * dbSelectContributionsPageWithUser, each with its messages too, oldest first, without their
 * authors and without deleted ones.
 */
export async function dbSelectContributionsPageWithUserAndMessages(
  filter: ContributionFilter,
  currentPage: number,
  pageSize: number,
  order: Order,
): Promise<[DbContribution[], number]> {
  const [rows, total] = await pageWithCount(filter, (tx) => {
    const page = pageOfIds(tx, filter, currentPage, pageSize, order)
    return tx
      .select({
        contribution: getColumns(contributionsTable),
        user: usersTable,
        emailContact: userContactsTable,
        message: contributionMessagesTable,
      })
      .from(contributionsTable)
      .innerJoin(page, eq(page.id, contributionsTable.id))
      .leftJoin(
        usersTable,
        and(eq(usersTable.id, contributionsTable.userId), isNull(usersTable.deletedAt)),
      )
      .leftJoin(
        userContactsTable,
        and(eq(userContactsTable.id, usersTable.emailId), isNull(userContactsTable.deletedAt)),
      )
      .leftJoin(
        contributionMessagesTable,
        and(
          eq(contributionMessagesTable.contributionId, contributionsTable.id),
          isNull(contributionMessagesTable.deletedAt),
        ),
      )
      .orderBy(
        ...pageOrder(order),
        asc(contributionMessagesTable.createdAt),
        asc(contributionMessagesTable.id),
      )
  })
  const contributions = withMessages(
    rows.map(({ contribution, user, emailContact, message }) => ({
      contribution: {
        ...contribution,
        user: user && { ...user, emailContact: emailContact ?? undefined },
      },
      message,
    })),
  )
  return [contributions, total]
}

/** The ids of the groups that occur among the contributions the filter leaves. */
export async function dbSelectCreationGroupIdsOfContributions(
  filter: ContributionFilter,
): Promise<number[]> {
  const rows = await drizzleDb()
    .selectDistinct({ id: contributionCreationGroupsTable.creationGroupId })
    .from(contributionsTable)
    .innerJoin(
      contributionCreationGroupsTable,
      eq(contributionCreationGroupsTable.contributionId, contributionsTable.id),
    )
    .where(contributionsWhere(filter))
  return rows.map(({ id }) => id)
}
