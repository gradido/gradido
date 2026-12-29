import { Paginated } from '@arg/Paginated'
import { SearchContributionsFilterArgs } from '@arg/SearchContributionsFilterArgs'
import { ContributionStatus } from '@enum/ContributionStatus'
import { RoleNames } from '@enum/RoleNames'
import {
  Contribution as DbContribution,
  UserRoleSelect as DbUserRole,
  dbSelectUserRole,
  dbUpdateUserRoleVisibleCreationGroups,
} from 'database'
import { handledCreationGroupsOf } from '@/data/HandledCreationGroups.logic'
import type { HandledCreationGroups } from '@/data/HandledCreationGroups.schema'
import { LogError } from '@/server/LogError'
import {
  buildModeratorScopePredicate,
  findContributions,
  HANDLED_FILTER,
  parseModeratorScope,
  UNTAGGED_FILTER,
} from './findContributions'
import { resolveCreationGroups } from './resolveCreationGroups'

// Both moderator kinds are scoped alike: a MODERATOR_AI is a moderator who may additionally
// use Crea — not a wider role. Every visibility-scope check goes through this helper, so a
// moderator-like role cannot silently slip past the scope. Admins stay unrestricted.
export const isScopedModeratorRole = (role?: string | null): boolean =>
  role === RoleNames.MODERATOR || role === RoleNames.MODERATOR_AI

// The visibility scope is a real access boundary, not merely a list filter: a scoped
// moderator may only act on contributions their scope covers. This gates the action being
// attempted NOW — anything they did earlier stays untouched in the record, it just cannot
// be continued once the group is taken away. Matching runs through the very same predicate
// as the contribution list, so view and action can never disagree.
export const isContributionInModeratorScope = async (
  contributionId: number,
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups'> | null,
): Promise<boolean> => {
  if (!role || !isScopedModeratorRole(role.role)) {
    return true
  }
  const scope = parseModeratorScope(role.visibleCreationGroups)
  if (!scope) {
    return true
  }
  const predicate = buildModeratorScopePredicate(scope)
  if (!predicate) {
    return true
  }
  const inScope = await DbContribution.createQueryBuilder('Contribution')
    // A deleted contribution still belongs to its group. Without this the guard would
    // refuse every soft-deleted row, and a scoped moderator could not open the history of
    // one of their own group's deleted contributions.
    .withDeleted()
    .where('Contribution.id = :contributionId', { contributionId })
    .andWhere(predicate.sql, predicate.params)
    .getCount()
  return inScope > 0
}

export const assertContributionInModeratorScope = async (
  contributionId: number,
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups'> | null,
): Promise<void> => {
  if (!(await isContributionInModeratorScope(contributionId, role))) {
    throw new LogError('Contribution is outside the moderator group scope', contributionId)
  }
}

// Group functions: a moderator's visibility scope, stored as a JSON array on
// user_roles.visible_creation_groups. Values are canonical creation groups plus the reserved
// sentinels '*all' (see everything) and '*untagged' (contributions without a tag).
const SCOPE_SENTINELS = ['*all', '*untagged']

// How a user's groups read on the community info page: which groups they moderate, and
// whether they are unrestricted. An empty scope, a missing scope and the '*all' sentinel
// all mean "no restriction" — the very reading the contribution list uses — so a moderator
// nobody has assigned yet is shown as covering everything instead of covering nothing.
// Roles that are not scoped at all (admins) are unrestricted by definition.
export interface ModeratorCreationGroups {
  tags: string[]
  seesAllCreationGroups: boolean
  seesUntagged: boolean
}

// Only these two fields are read, so a row of any query will do: the mail about a support
// request reads the moderators through Drizzle (supportTicketModeratorsMail.ts).
export const describeModeratorCreationGroups = (
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups'> | null,
): ModeratorCreationGroups => {
  if (!role || !isScopedModeratorRole(role.role)) {
    return { tags: [], seesAllCreationGroups: true, seesUntagged: true }
  }
  const scope = parseModeratorScope(role.visibleCreationGroups)
  // An empty array reads the same as a missing one: the contribution list applies no
  // predicate for it, so the description has to say "unrestricted" too, or the admin would
  // show a cage the backend does not enforce.
  if (!scope || scope.length === 0 || scope.includes('*all')) {
    return { tags: [], seesAllCreationGroups: true, seesUntagged: true }
  }
  const tags = scope.filter((tag) => tag.length > 0 && !tag.startsWith('*'))
  // '*untagged' is stripped from the tag list — it is not a group — but whether it is part
  // of the scope has to survive, or the admin cannot offer a filter that reaches the
  // ungrouped contributions this moderator is assigned to.
  // Only sentinels left (in practice just '*untagged'): a real, narrow assignment, not a
  // free pass — the page lists these moderators under their own heading.
  return { tags, seesAllCreationGroups: false, seesUntagged: scope.includes(UNTAGGED_FILTER) }
}

// What handledCreationGroupsOf asks of a role, for both columns.
const seesAllCreationGroups = (role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups'> | null) =>
  describeModeratorCreationGroups(role).seesAllCreationGroups

// "Meine Gruppen" of the creations of the role a request loaded: the choice of one who sees every
// group, else null (handledCreationGroupsOf). The one reading for the creation page, its counts, the
// number of contributions at "Admin" in the wallet and the choice's own query (MG1, MG3), so that
// they cannot answer differently.
export const handledCreationGroupsOfRole = (
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups' | 'handledCreationGroups'> | null,
): HandledCreationGroups | null =>
  handledCreationGroupsOf(role?.handledCreationGroups, seesAllCreationGroups(role))

// "Meine Gruppen" of the support (MG2b): the same rule over the support's own column. The one
// reading for the support's list and count, the number of requests at "Admin" in the wallet and the
// choice's own query.
export const handledSupportGroupsOfRole = (
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups' | 'handledSupportGroups'> | null,
): HandledCreationGroups | null =>
  handledCreationGroupsOf(role?.handledSupportGroups, seesAllCreationGroups(role))

// The groups a role's contribution lists are held to: a scoped moderator's scope, else null --
// what adminListContributions hands findContributions.
export const moderatorScopeOfRole = (
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups'> | null,
): string[] | null =>
  role && isScopedModeratorRole(role.role) ? parseModeratorScope(role.visibleCreationGroups) : null

// What is open in "Meine Gruppen" of the role (MG3), waiting for the moderation or for the member,
// without what waits for a resubmission still to come: the number at "Schöpfung" in the admin's
// menu and "Heute: n offene Schöpfungen" on its start page, the two lines of `waitingForModeration`
// and `waitingForMember` of adminOpenCreationCounts together (Bernd's choice, 01.12.2026: the
// number of the admin's menu, for a question back whose resubmission came due needs the moderation
// too) -- the filter, the scope and the choice
// adminListContributions hands findContributions for it, in one place. Not its relations: it joins
// the member and the address because its empty search word counts as one, and a left join changes
// no COUNT(DISTINCT id).
export const countOpenContributions = async (
  role?: Pick<DbUserRole, 'role' | 'visibleCreationGroups' | 'handledCreationGroups'> | null,
): Promise<number> => {
  const filter = Object.assign(new SearchContributionsFilterArgs(), {
    statusFilter: [ContributionStatus.PENDING, ContributionStatus.IN_PROGRESS],
    hideResubmission: true,
    creationGroup: HANDLED_FILTER,
  })
  const [, count] = await findContributions(
    new Paginated(),
    filter,
    true,
    undefined,
    true,
    moderatorScopeOfRole(role),
    handledCreationGroupsOfRole(role),
  )
  return count
}

export const loadModeratorScope = async (userId: number): Promise<string[]> => {
  const role = await dbSelectUserRole(userId)
  return parseModeratorScope(role?.visibleCreationGroups ?? null) ?? []
}

export async function saveModeratorScope(userId: number, scope: string[]): Promise<string[]> {
  const seen = new Set<string>()
  const normalised: string[] = []
  for (const raw of scope) {
    const value = raw.trim()
    if (value.length === 0) {
      continue
    }
    const token = SCOPE_SENTINELS.includes(value) ? value : value.replace(/^#+/, '')
    if (!seen.has(token)) {
      seen.add(token)
      normalised.push(token)
    }
  }
  const badSentinels = normalised.filter(
    (token) => token.startsWith('*') && !SCOPE_SENTINELS.includes(token),
  )
  if (badSentinels.length > 0) {
    throw new LogError('Unknown scope value(s)', badSentinels.join(', '))
  }
  const realTags = normalised.filter((token) => !token.startsWith('*'))
  let stored = normalised
  if (realTags.length > 0) {
    // creationGroupTagKey decides which spellings mean the same group -- see resolveCreationGroups.
    const known = await resolveCreationGroups(realTags)
    const unknown = realTags.filter((tag) => !known.has(tag))
    if (unknown.length > 0) {
      throw new LogError('Unknown creation group(s)', unknown.join(', '))
    }
    // Store the canonical spelling, not what the caller typed: the rename compares these
    // strings exactly.
    //
    // ⚠️ And collapse again afterwards. The Set above ran on what the caller typed and is
    // case-sensitive, while creationGroupTagKey is not -- so "feuerwehr" and
    // "Feuerwehr" both survive it and then fold into the same canonical spelling here. Left
    // alone, the scope would carry the same group twice: harmless to the predicate, but the
    // admin lists it twice and it is stored that way for good.
    const canonicalised = normalised.map((token) =>
      token.startsWith('*') ? token : (known.get(token)?.tag ?? token),
    )
    stored = [...new Set(canonicalised)]
  }
  const userRole = await dbSelectUserRole(userId)
  if (userRole) {
    const result = await dbUpdateUserRoleVisibleCreationGroups(
      userRole.id,
      stored.length > 0 ? JSON.stringify(stored) : null,
    )
    if (!result.success) {
      throw new Error(`Error updating user role for user: ${userId}`)
    }
  } else {
    throw new LogError('User has no role to scope', userId)
  }
  return stored
}
