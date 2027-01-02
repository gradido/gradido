// AI-GENERATED — not an architecture reference
import { and, eq, isNull, ne, or } from 'drizzle-orm'
import { Uuid } from 'shared'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import {
  ContributionImageInsert,
  contributionImagesTable,
  contributionMessagesTable,
  contributionsTable,
  NO_MESSAGE,
} from '../schemas/drizzle.schema'

/**
 * A picture for the member whose contribution it is: of the contribution itself, or of a message of
 * its thread but the moderation's notes. ⛔ Null for everything else alike -- no such picture,
 * another member's contribution, a note --, and the rule stands here, where no caller can forget
 * it. A deleted contribution keeps its pictures: the member's list shows it with its thread
 * (loadUserContributions).
 */
export async function dbSelectContributionImageOfOwner(
  imageUuid: Uuid,
  ownerId: number,
): Promise<Buffer | null> {
  const [row] = await drizzleDb()
    .select({ image: contributionImagesTable.image })
    .from(contributionImagesTable)
    .innerJoin(
      contributionsTable,
      and(
        eq(contributionsTable.id, contributionImagesTable.contributionId),
        eq(contributionsTable.userId, ownerId),
      ),
    )
    .leftJoin(
      contributionMessagesTable,
      eq(contributionMessagesTable.id, contributionImagesTable.contributionMessageId),
    )
    .where(
      and(
        eq(contributionImagesTable.imageUuid, imageUuid),
        or(
          eq(contributionImagesTable.contributionMessageId, NO_MESSAGE),
          and(
            ne(contributionMessagesTable.type, 'MODERATOR'),
            isNull(contributionMessagesTable.deletedAt),
          ),
        ),
      ),
    )
  return row?.image ?? null
}

/**
 * A picture and the contribution it belongs to, for the moderation: of the contribution itself, or
 * of a message or a note that is not deleted. ⛔ The caller holds the contribution against the
 * moderator's scope before the picture leaves the server.
 */
export async function dbSelectContributionImage(
  imageUuid: Uuid,
): Promise<{ contributionId: number; image: Buffer } | null> {
  const [row] = await drizzleDb()
    .select({
      contributionId: contributionImagesTable.contributionId,
      image: contributionImagesTable.image,
    })
    .from(contributionImagesTable)
    .leftJoin(
      contributionMessagesTable,
      eq(contributionMessagesTable.id, contributionImagesTable.contributionMessageId),
    )
    .where(
      and(
        eq(contributionImagesTable.imageUuid, imageUuid),
        isNull(contributionMessagesTable.deletedAt),
      ),
    )
  return row ?? null
}

/**
 * Files the picture of a contribution, or with `contributionMessageId` that of a message, in the
 * transaction that files its words: they are there together or not at all.
 */
export async function dbInsertContributionImage(
  row: ContributionImageInsert,
  tx: DrizzleTransaction,
): Promise<void> {
  await tx.insert(contributionImagesTable).values(row)
}

/** Takes the picture of the contribution itself away, where it has one; those of its thread stay. */
export async function dbDeleteContributionImage(
  contributionId: number,
  tx: DrizzleTransaction,
): Promise<void> {
  await tx
    .delete(contributionImagesTable)
    .where(
      and(
        eq(contributionImagesTable.contributionId, contributionId),
        eq(contributionImagesTable.contributionMessageId, NO_MESSAGE),
      ),
    )
}
