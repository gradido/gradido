import {
  type CreationGroupSelect,
  dbReplaceUserCreationGroups,
  dbSelectUserCreationGroups,
  findCreationGroupsByIds,
} from 'database'
import { LogError } from '@/server/LogError'

// Group functions: a user's personal creation-group list. The entry with the
// lowest sort order is the user's main group (pre-filled on submission). Returned as the
// CreationGroup rows, in list order.
export const loadUserCreationGroups = (userId: number): Promise<CreationGroupSelect[]> =>
  dbSelectUserCreationGroups(userId)

// Replace a user's personal list with the given groups, in this order (first = main group).
// Every id must be a group; an unknown one is rejected. Duplicates are collapsed, the first
// place wins.
export const saveUserCreationGroups = async (
  userId: number,
  creationGroupIds: number[],
): Promise<CreationGroupSelect[]> => {
  const ordered = [...new Set(creationGroupIds)]
  const known = new Set((await findCreationGroupsByIds(ordered)).map(({ id }) => id))
  const unknown = ordered.filter((id) => !known.has(id))
  if (unknown.length > 0) {
    throw new LogError('Unknown creation group(s)', unknown.join(', '))
  }
  // ⚠️ One transaction, because this is a REPLACEMENT and the delete alone is destructive.
  // Committed separately, a failing save would leave the member with no list at all -- and
  // two calls arriving together could interleave into a mixed one.
  await dbReplaceUserCreationGroups(userId, ordered)
  return loadUserCreationGroups(userId)
}
