import { Paginated } from '@arg/Paginated'
import { SearchContributionsFilterArgs } from '@arg/SearchContributionsFilterArgs'
import { AppDatabase, Contribution as DbContribution } from 'database'
import { creationGroupTagKey, searchWords } from 'shared'
import { Brackets, In, IsNull, LessThanOrEqual, Like, MoreThan, SelectQueryBuilder } from 'typeorm'

import type { HandledCreationGroups } from '@/data/HandledCreationGroups.schema'
import { LogError } from '@/server/LogError'

interface Relations {
  [key: string]: boolean | Relations
}

function joinRelationsRecursive(
  relations: Relations,
  queryBuilder: SelectQueryBuilder<DbContribution>,
  currentPath: string,
): void {
  for (const key in relations) {
    // `false` means "not asked for". It used to be joined all the same, so every relation
    // the caller named came along whether it was wanted or not.
    if (!relations[key]) {
      continue
    }
    queryBuilder.leftJoinAndSelect(`${currentPath}.${key}`, key)
    if (typeof relations[key] === 'object') {
      // If it's a nested relation
      joinRelationsRecursive(relations[key] as Relations, queryBuilder, key)
    }
  }
}

// --- Group functions: creation-group filter + moderator visibility scope ---

// A contribution "carries" tag T if it is linked to T. Nothing else — the memo is not
// consulted. The inline "#tag" convention that predates the group field is no longer
// resolved on read; that stock is adopted into real links per group, from the admin.
//
// Both this and UNTAGGED_SQL are served by idx_ccg_contribution_id, so they stay cheap on a
// large table. That is the point of reading links only: the previous version compared the
// memo against every group with a leading-wildcard LIKE, which no index can help with.
// The parameter is the tag's creationGroupTagKey.
function tagMatchSql(key: string): string {
  return (
    `EXISTS (SELECT 1 FROM contribution_creation_groups cgt ` +
    `INNER JOIN creation_groups gt ON gt.id = cgt.creation_group_id ` +
    `WHERE cgt.contribution_id = Contribution.id AND gt.tag_key = :${key})`
  )
}

// The one token that stands for "belongs to no group". Used by the moderator scope and by
// the group filter, so both mean exactly the same set of contributions.
export const UNTAGGED_FILTER = '*untagged'

// Its complement, offered by the group filter only: everything that does belong to some
// group. "all" (the empty filter) plus these two cover every contribution exactly once.
export const GROUPED_FILTER = '*grouped'

// "Meine Gruppen" (MG1): the groups the signed-in moderator handles themself, as the admin's start
// page and creation page ask for them. What it stands for the resolver decides
// (handledCreationGroupsOf): the choice of one who sees every group; for everybody else nothing
// beyond what they see, so it is a valid filter for every role.
export const HANDLED_FILTER = '*handled'

// "Untagged" = no group moderator is looking after this: the contribution is linked to no
// group. Exactly the complement of "linked to some group", so "all" plus these two cover
// every contribution once.
const UNTAGGED_SQL =
  `NOT EXISTS (SELECT 1 FROM contribution_creation_groups cgt ` +
  `WHERE cgt.contribution_id = Contribution.id)`

// Parse a moderator's stored scope (JSON text on user_roles.visible_creation_groups) into a
// string array. null (= no restriction) for empty/invalid input.
export const parseModeratorScope = (raw: string | null | undefined): string[] | null => {
  if (!raw) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return null
    }
    return parsed.filter((entry): entry is string => typeof entry === 'string')
  } catch {
    return null
  }
}

// Build the SQL predicate for a moderator scope, or null when the scope imposes no
// restriction ('*all', or nothing selectable at all). Shared by the contribution list and
// the per-contribution action guard, so the two can never drift apart.
export function buildModeratorScopePredicate(
  moderatorScope: string[],
): { sql: string; params: Record<string, string> } | null {
  if (moderatorScope.includes('*all')) {
    return null
  }
  const realTags = moderatorScope.filter((tag) => tag.length > 0 && !tag.startsWith('*'))
  const includeUntagged = moderatorScope.includes(UNTAGGED_FILTER)
  if (realTags.length === 0 && !includeUntagged) {
    return null
  }
  const parts: string[] = []
  const params: Record<string, string> = {}
  realTags.forEach((tag, index) => {
    const key = `scopeTag${index}`
    parts.push(tagMatchSql(key))
    params[key] = creationGroupTagKey(tag)
  })
  if (includeUntagged) {
    parts.push(UNTAGGED_SQL)
  }
  return { sql: `(${parts.join(' OR ')})`, params }
}

// A single group filter, as picked from the dropdown in the admin or in the wallet: one group by
// its id, or one of two reserved tokens -- '*untagged' selects the contributions no group
// moderator is looking after, '*grouped' their complement. Null where nothing is filtered.
export function buildCreationGroupPredicate({
  creationGroup,
  creationGroupId,
}: {
  creationGroup?: string | null
  creationGroupId?: number | null
}): { sql: string; params: Record<string, number> } | null {
  if (creationGroupId) {
    return {
      sql:
        `EXISTS (SELECT 1 FROM contribution_creation_groups cgf ` +
        `WHERE cgf.contribution_id = Contribution.id AND cgf.creation_group_id = :creationGroupFilterId)`,
      params: { creationGroupFilterId: creationGroupId },
    }
  }
  if (creationGroup === UNTAGGED_FILTER) {
    return { sql: UNTAGGED_SQL, params: {} }
  }
  if (creationGroup === GROUPED_FILTER) {
    return { sql: `(NOT ${UNTAGGED_SQL})`, params: {} }
  }
  if (creationGroup) {
    throw new LogError('Unknown creation group filter', creationGroup)
  }
  return null
}

// The ticked groups, by their numbers, OR the contributions in no group where "no group" is
// ticked. A choice names at least one of the two (parseHandledCreationGroups), or is off and finds
// nothing (MG5). Its parameter has a name of its own: the scope's (scopeTag…) and the filter's would
// overwrite it in the one query.
export const buildHandledPredicate = (
  choice: HandledCreationGroups,
): { sql: string; params: Record<string, number[]> } => {
  if (choice.off) {
    return { sql: '(1 = 0)', params: {} }
  }
  const parts: string[] = []
  if (choice.groupIds.length > 0) {
    parts.push(
      `EXISTS (SELECT 1 FROM contribution_creation_groups cgh ` +
        `WHERE cgh.contribution_id = Contribution.id ` +
        `AND cgh.creation_group_id IN (:...handledGroupIds))`,
    )
  }
  if (choice.untagged) {
    parts.push(UNTAGGED_SQL)
  }
  return {
    sql: `(${parts.join(' OR ')})`,
    params: choice.groupIds.length > 0 ? { handledGroupIds: choice.groupIds } : {},
  }
}

export async function findContributions(
  { pageSize, currentPage, order }: Paginated,
  filter: SearchContributionsFilterArgs,
  withDeleted = false,
  relations: Relations | undefined = undefined,
  countOnly = false,
  moderatorScope: string[] | null = null,
  // what HANDLED_FILTER stands for in this request, null for no restriction
  handled: HandledCreationGroups | null = null,
): Promise<[DbContribution[], number]> {
  const connection = AppDatabase.getInstance()
  if (!connection.isConnected()) {
    throw new LogError('Cannot connect to db')
  }
  const queryBuilder = connection
    .getDataSource()
    .getRepository(DbContribution)
    .createQueryBuilder('Contribution')
  if (relations) {
    joinRelationsRecursive(relations, queryBuilder, 'Contribution')
  }
  if (withDeleted) {
    queryBuilder.withDeleted()
  }
  queryBuilder.where({
    ...(filter.statusFilter?.length && { contributionStatus: In(filter.statusFilter) }),
    ...(filter.userId && { userId: filter.userId }),
  })
  const now = new Date(new Date().toUTCString())
  if (filter.hideResubmission) {
    queryBuilder.andWhere(
      new Brackets((qb) => {
        qb.where({ resubmissionAt: IsNull() }).orWhere({ resubmissionAt: LessThanOrEqual(now) })
      }),
    )
  }
  if (filter.onlyResubmission) {
    queryBuilder.andWhere({ resubmissionAt: MoreThan(now) })
  }
  queryBuilder.printSql()
  // Every word of the text has to turn up somewhere in the row, in any order, so that "Michael
  // Müller" finds "Michael E." "Müller". One word may sit in the name and the next in the memo.
  searchWords(filter.query ?? '').forEach((word, index) => {
    const wordKey = `word${index}`
    queryBuilder.andWhere(
      new Brackets((qb) => {
        qb.where({ memo: Like(`%${word}%`) })
        if (relations?.user) {
          qb.orWhere(`user.first_name LIKE :${wordKey}`, { [wordKey]: `%${word}%` })
            .orWhere(`user.last_name LIKE :${wordKey}`)
            .orWhere(`user.alias LIKE :${wordKey}`)
            .orWhere(`emailContact.email LIKE :${wordKey}`)
        }
      }),
    )
  })
  // Creation-group filter from the admin UI (a single selected group). Separate from the
  // free-text `query` above, so both can be applied at the same time.
  //
  // ⛔ "Meine Gruppen" before the general branch, which refuses a token it does not know.
  if (filter.creationGroup === HANDLED_FILTER) {
    if (handled) {
      const handledPredicate = buildHandledPredicate(handled)
      queryBuilder.andWhere(handledPredicate.sql, handledPredicate.params)
    }
  } else {
    const groupPredicate = buildCreationGroupPredicate(filter)
    if (groupPredicate) {
      queryBuilder.andWhere(groupPredicate.sql, groupPredicate.params)
    }
  }
  // Hard moderator visibility scope: a group moderator only sees the contributions of the
  // tags they are authorised for. null / '*all' = no restriction (existing moderators keep
  // full visibility); '*untagged' = contributions without any tag.
  if (moderatorScope) {
    const scopePredicate = buildModeratorScopePredicate(moderatorScope)
    if (scopePredicate) {
      queryBuilder.andWhere(scopePredicate.sql, scopePredicate.params)
    }
  }
  if (countOnly) {
    return [[], await queryBuilder.getCount()]
  }
  return queryBuilder
    .orderBy('Contribution.createdAt', order)
    .addOrderBy('Contribution.id', order)
    .skip((currentPage - 1) * pageSize)
    .take(pageSize)
    .getManyAndCount()
}
