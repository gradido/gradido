// AI-GENERATED — not an architecture reference
import { EntityManager } from 'typeorm'
import { ContributionImageInsert, NO_MESSAGE } from '../schemas/drizzle.schema'

// In the TypeORM transaction that files the words, so that both are there or neither: a Drizzle
// write would stand outside of it.

/** Files the picture of a contribution, or with `contributionMessageId` that of a message. */
export async function dbInsertContributionImage(
  row: ContributionImageInsert,
  manager: EntityManager,
): Promise<void> {
  await manager.query(
    `INSERT INTO contribution_images
      (image_uuid, contribution_id, contribution_message_id, width, height, image, mime_type)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      Buffer.from(row.imageUuid.bytes),
      row.contributionId,
      row.contributionMessageId ?? NO_MESSAGE,
      row.width,
      row.height,
      row.image,
      row.mimeType,
    ],
  )
}

/** Takes the picture of the contribution itself away, where it has one; those of its thread stay. */
export async function dbDeleteContributionImage(
  contributionId: number,
  manager: EntityManager,
): Promise<void> {
  await manager.query(
    'DELETE FROM contribution_images WHERE contribution_id = ? AND contribution_message_id = ?',
    [contributionId, NO_MESSAGE],
  )
}
