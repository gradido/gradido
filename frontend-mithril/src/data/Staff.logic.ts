// AI-GENERATED — not an architecture reference

import { sortedByCreationGroupLabel } from '@frontend/utils/creationGroupLabel'
import { RoleNames } from 'shared/browser'
import { locale } from '@/i18n'
import type { CreationGroup, Staff } from '@/schema'

// a moderator with Crea is a moderator, with the same groups
const MODERATOR_ROLES: string[] = [RoleNames.MODERATOR, RoleNames.MODERATOR_AI]

/**
 * Who stands where on the page of the community's facts, each list by alias: the
 * administrators; under every group, by its label, the moderators who look after it; the moderators of the
 * contributions without a group; those who look after every group.
 */
export function staffSections(staff: Staff, groups: CreationGroup[]) {
  const byAlias = [...staff].sort((a, b) =>
    a.alias.localeCompare(b.alias, undefined, { sensitivity: 'base' }),
  )
  const moderators = byAlias.filter((member) => MODERATOR_ROLES.includes(member.role))
  return {
    admins: byAlias.filter((member) => member.role === RoleNames.ADMIN),
    groups: sortedByCreationGroupLabel(groups, locale).map((group) => ({
      group,
      moderators: moderators.filter((member) => member.visibleCreationGroups.includes(group.tag)),
    })),
    // a moderator of some groups and the ungrouped ones stands under both
    untagged: moderators.filter((member) => !member.seesAllCreationGroups && member.seesUntagged),
    allGroups: moderators.filter((member) => member.seesAllCreationGroups),
  }
}
