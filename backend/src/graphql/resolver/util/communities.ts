import {
  CommunitiesSelect,
  communitiesTable,
  dbFindAuthenticatedForeignCommunityByIdentifier,
  drizzleDb,
  getForeignCommunities,
  getHomeCommunityDrizzle,
} from 'database'
import { asc, isNotNull } from 'drizzle-orm'
import { CommunityIdentifier, Uuid } from 'shared'

/**
 * The community uuid a member reference is meant for.
 *
 * The wallet passes on what the booking or the contact row gave it, and that is always a
 * uuid -- the server hands out no member without one. The member ref inputs still declare
 * the field nullable, though, and this is the one reading of a null they get: THIS
 * community, the only one a member could ever have been without a uuid in.
 */
export async function resolveCommunityUuid(communityUuid: Uuid | null | undefined): Promise<Uuid> {
  if (communityUuid) {
    return communityUuid
  }
  return (await getHomeCommunityDrizzle()).communityUuid
}

/**
 * Whether the identifier (uuid, url, name or public key) names this community. Asked of the
 * cached home community, without regard to case, as the database compared it.
 */
export async function isHomeCommunity(communityIdentifier: CommunityIdentifier): Promise<boolean> {
  const homeCom = await getHomeCommunityDrizzle()
  if (communityIdentifier instanceof Uuid) {
    return homeCom.communityUuid.equals(communityIdentifier)
  }
  if (typeof communityIdentifier === 'string') {
    const lowerCommunityIdentifier = communityIdentifier.toLowerCase()
    return (
      homeCom.url.toLowerCase() === lowerCommunityIdentifier ||
      homeCom.name?.toLowerCase() === lowerCommunityIdentifier
    )
  }
  return homeCom.publicKey.equals(communityIdentifier)
}

/** The uuid of the community the identifier names; null for one this server does not know. */
export async function findCommunityUuid(
  communityIdentifier: CommunityIdentifier,
): Promise<Uuid | null> {
  if (communityIdentifier instanceof Uuid) {
    return communityIdentifier
  }
  if (await isHomeCommunity(communityIdentifier)) {
    return (await getHomeCommunityDrizzle()).communityUuid
  }
  const community = await dbFindAuthenticatedForeignCommunityByIdentifier(communityIdentifier)
  return community?.communityUuid ?? null
}

/**
 * Retrieves the name of the community with the given uuid.
 * @param communityUuid The uuid of the community.
 * @returns A promise that resolves to the name of the community. If the community does not exist or has no name,
 *          an empty string is returned.
 */
/**
 * The name of the community a member belongs to, null when it is unknown or has none. From the
 * cached communities.
 */
export async function communityNameOf(member: {
  foreign: boolean
  communityUuid: Uuid
}): Promise<string | null> {
  const community = !member.foreign
    ? await getHomeCommunityDrizzle()
    : (await getForeignCommunities()).get(member.communityUuid.key)
  return community?.name ?? null
}

export async function getCommunityName(communityUuid: Uuid): Promise<string> {
  const homeCom = await getHomeCommunityDrizzle()
  if (homeCom.communityUuid.equals(communityUuid)) {
    return homeCom.name ?? ''
  }
  return (await getForeignCommunities()).get(communityUuid.key)?.name ?? ''
}

export async function getAuthenticatedCommunities(): Promise<CommunitiesSelect[]> {
  return await drizzleDb()
    .select()
    .from(communitiesTable)
    .where(isNotNull(communitiesTable.communityUuid))
    .orderBy(asc(communitiesTable.name))
}
