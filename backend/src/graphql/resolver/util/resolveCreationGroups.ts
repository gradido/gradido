import { type CreationGroupSelect, dbSelectCreationGroupsByTags } from 'database'
import { creationGroupTagKey } from 'shared'

// Resolve typed spellings to the creation-group rows, for the moderator scope, which stores tags.
// Which spellings are the same group decides creationGroupTagKey. From the database, not the
// cache: the scope stores the tag found here, and a stale one would stay stored after a rename.
//
// Returns a map from the spelling as GIVEN to the row, so a caller can keep the order it was
// handed and still write the stored spelling.
export async function resolveCreationGroups(
  tags: string[],
): Promise<Map<string, CreationGroupSelect>> {
  const byKey = new Map(
    (await dbSelectCreationGroupsByTags(tags)).map((group) => [group.tagKey, group]),
  )
  const resolved = new Map<string, CreationGroupSelect>()
  for (const tag of tags) {
    const group = byKey.get(creationGroupTagKey(tag))
    if (group) {
      resolved.set(tag, group)
    }
  }
  return resolved
}
