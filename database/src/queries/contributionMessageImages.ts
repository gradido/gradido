// AI-GENERATED — not an architecture reference
import { and, eq, inArray, isNull, ne } from 'drizzle-orm'
import { Uuid } from 'shared'
import { drizzleDb } from '../AppDatabase'
import {
  contributionMessageImagesTable,
  contributionMessagesTable,
  contributionsTable,
} from '../schemas/drizzle.schema'

/** What a thread names a picture by, never the picture: what to fetch it by, and its size. */
export interface ContributionMessageImageInfo {
  contributionMessageId: number
  imageUuid: Uuid
  width: number
  height: number
}

/** The pictures of these messages, in one query for a whole page of threads. */
export async function dbSelectContributionMessageImageInfos(
  contributionMessageIds: number[],
): Promise<ContributionMessageImageInfo[]> {
  if (contributionMessageIds.length === 0) {
    return []
  }
  return drizzleDb()
    .select({
      contributionMessageId: contributionMessageImagesTable.contributionMessageId,
      imageUuid: contributionMessageImagesTable.imageUuid,
      width: contributionMessageImagesTable.width,
      height: contributionMessageImagesTable.height,
    })
    .from(contributionMessageImagesTable)
    .where(inArray(contributionMessageImagesTable.contributionMessageId, contributionMessageIds))
}

/**
 * A picture for the member whose contribution it is, as they read the thread: of every message but
 * the moderation's notes. ⛔ Null for everything else alike -- no such picture, another member's
 * contribution, a note --, and the rule stands here, where no caller can forget it. A deleted
 * contribution keeps its pictures: the member's list shows it with its thread
 * (loadUserContributions).
 */
export async function dbSelectContributionMessageImageOfOwner(
  imageUuid: Uuid,
  ownerId: number,
): Promise<Buffer | null> {
  const [row] = await drizzleDb()
    .select({ image: contributionMessageImagesTable.image })
    .from(contributionMessageImagesTable)
    .innerJoin(
      contributionMessagesTable,
      eq(contributionMessagesTable.id, contributionMessageImagesTable.contributionMessageId),
    )
    .innerJoin(
      contributionsTable,
      eq(contributionsTable.id, contributionMessagesTable.contributionId),
    )
    .where(
      and(
        eq(contributionMessageImagesTable.imageUuid, imageUuid),
        eq(contributionsTable.userId, ownerId),
        ne(contributionMessagesTable.type, 'MODERATOR'),
        isNull(contributionMessagesTable.deletedAt),
      ),
    )
  return row?.image ?? null
}

/**
 * A picture and the contribution its message belongs to, for the moderation. ⛔ The caller holds
 * the contribution against the moderator's scope before the picture leaves the server.
 */
export async function dbSelectContributionMessageImage(
  imageUuid: Uuid,
): Promise<{ contributionId: number; image: Buffer } | null> {
  const [row] = await drizzleDb()
    .select({
      contributionId: contributionMessagesTable.contributionId,
      image: contributionMessageImagesTable.image,
    })
    .from(contributionMessageImagesTable)
    .innerJoin(
      contributionMessagesTable,
      eq(contributionMessagesTable.id, contributionMessageImagesTable.contributionMessageId),
    )
    .where(
      and(
        eq(contributionMessageImagesTable.imageUuid, imageUuid),
        isNull(contributionMessagesTable.deletedAt),
      ),
    )
  return row ?? null
}
