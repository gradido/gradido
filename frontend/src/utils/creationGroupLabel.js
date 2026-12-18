// Group functions: how a group is written in the WALLET wherever it is shown — the
// contribution lists, the selection dropdowns and the community info page. Just the name: on
// a phone "Name (#tag)" is too wide for the double name, and the names are self-explanatory.
// The bare "#tag" stays only as a fallback for an old inline hashtag that has no group name.
// (The admin writes a group the same way since 25.10.2026, in a helper of its own.)
export function creationGroupLabel(creationGroup) {
  return creationGroup.name || `#${creationGroup.tag}`
}

/**
 * The groups in the order of their labels, as the language `locale` sorts them: the order a
 * member reads them in, whatever their tags are.
 *
 * @template {{ tag: string, name: string | null }} CreationGroup
 * @param {CreationGroup[]} creationGroups
 * @param {string} locale
 * @returns {CreationGroup[]}
 */
export function sortedByCreationGroupLabel(creationGroups, locale) {
  const collator = new Intl.Collator(locale)
  return [...creationGroups].sort((one, other) =>
    collator.compare(creationGroupLabel(one), creationGroupLabel(other)),
  )
}

export function creationGroupLabels(creationGroups, locale) {
  return sortedByCreationGroupLabel(creationGroups ?? [], locale)
    .map(creationGroupLabel)
    .join(', ')
}
