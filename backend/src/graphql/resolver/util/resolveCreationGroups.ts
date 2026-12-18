import { type CreationGroupSelect, dbSelectCreationGroupByTag } from 'database'

// Resolve typed spellings to the creation-group rows, for the moderator scope, which stores tags.
// Which spellings are the same group decides creationGroupTagKey, in dbSelectCreationGroupByTag.
// From the database, not the cache: the scope stores the tag found here, and a stale one would
// stay stored after a rename. The lists hold a handful of groups, and this is a deliberate write
// action, so one lookup per input is affordable.
//
// Returns a map from the spelling as GIVEN to the row, so a caller can keep the order it was
// handed and still write the stored spelling.
export const resolveCreationGroups = async (
  tags: string[],
): Promise<Map<string, CreationGroupSelect>> => {
  const found = await Promise.all(
    tags.map(async (tag) => [tag, await dbSelectCreationGroupByTag(tag)] as const),
  )
  const resolved = new Map<string, CreationGroupSelect>()
  for (const [tag, row] of found) {
    if (row) {
      resolved.set(tag, row)
    }
  }
  return resolved
}
