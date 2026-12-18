// AI-GENERATED — not an architecture reference
// Group functions: how a group is written in the ADMIN wherever it is named -- the
// contribution rows, the group dropdowns and the moderator scope form.
//
// By its name alone, as the wallet writes it (frontend/src/utils/creationGroupLabel.js). The
// tag stood beside the name while it was all a group was known by; that is past (Bernd,
// 25.10.2026: the hashtags in the menus "können ersatzlos wegfallen"). The bare "#tag" stays
// for a group without a name -- an old inline hashtag adopted into a group --, which has
// nothing else to be known by. The page of the groups (CreationGroups.tsx) still shows each
// tag: there a group is made and its tag kept.
//
// ⚠️ Written out by hand at five sites until now, which is how the copies started to drift.
// Anything that names a group in the admin belongs here.
//
// The one place that does NOT use this is the adoption dialog's title (CreationGroups.tsx): it
// writes the same form by hand and prints the tag separately on the two lines below.
import { currentLocale } from '@/i18n'

export type CreationGroup = { name?: string | null; tag: string }

export const creationGroupLabel = (creationGroup: CreationGroup) =>
  creationGroup.name || `#${creationGroup.tag}`

export const creationGroupLabels = (creationGroups: CreationGroup[] | null | undefined) =>
  creationGroupsByLabel(creationGroups ?? [])
    .map(creationGroupLabel)
    .join(', ')

// The order the admin shows groups in: by label, in the language shown.
export function creationGroupsByLabel<Group extends CreationGroup>(creationGroups: Group[]) {
  return [...creationGroups].sort((a, b) =>
    creationGroupLabel(a).localeCompare(creationGroupLabel(b), currentLocale()),
  )
}

// The shape the ThemedSelect options want. The value is the id, as the select takes only strings.
export function creationGroupOption(creationGroup: CreationGroup & { id: number }) {
  return {
    value: String(creationGroup.id),
    text: creationGroupLabel(creationGroup),
  }
}
