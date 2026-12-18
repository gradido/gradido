// AI-GENERATED — not an architecture reference
/**
 * The choice of a group filter as ContributionFilterArgs takes it: a token ('*grouped',
 * '*untagged') as `creationGroup`, a group as its id in `creationGroupId`, null for all.
 */
export function creationGroupFilter(selected: string | number | null) {
  return {
    creationGroup: typeof selected === 'string' ? selected : null,
    creationGroupId: typeof selected === 'number' ? selected : null,
  }
}
