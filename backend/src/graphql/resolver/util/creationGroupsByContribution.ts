// Group functions: which groups each contribution belongs to, given the link rows and the
// canonical group rows.
//
// Kept apart from attachContributionCreationGroups, and free of any `database` import, so it can
// be tested without a database -- the two queries around it are plumbing, this is the part
// that can be wrong.
//
// In the order of the links: the clients sort by what they show.

// The least this needs to know about a group row.
interface GroupRow {
  id: number
}

interface Link {
  contributionId: number
  creationGroupId: number
}

export function creationGroupsByContribution<T extends GroupRow>(
  links: Link[],
  canonical: T[],
): Map<number, T[]> {
  const byId = new Map(canonical.map((tag) => [tag.id, tag]))
  const structured = new Map<number, T[]>()

  for (const link of links) {
    const tag = byId.get(link.creationGroupId)
    // A link whose group is gone is skipped rather than rendered as a hole. It cannot
    // happen through the app -- nothing deletes a group -- but the read must not depend on
    // that staying true.
    if (!tag) {
      continue
    }
    const list = structured.get(link.contributionId) ?? []
    list.push(tag)
    structured.set(link.contributionId, list)
  }
  return structured
}
