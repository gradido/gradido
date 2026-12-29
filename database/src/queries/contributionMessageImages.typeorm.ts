// AI-GENERATED — not an architecture reference
import { EntityManager } from 'typeorm'
import { ContributionMessageImageInsert } from '../schemas/drizzle.schema'

/**
 * Files the picture of a message in the TypeORM transaction that files the message, so that they
 * are there together or not at all: a Drizzle write would stand outside of it.
 */
export async function dbInsertContributionMessageImage(
  row: Pick<
    ContributionMessageImageInsert,
    'imageUuid' | 'contributionMessageId' | 'width' | 'height' | 'image' | 'mimeType'
  >,
  manager: EntityManager,
): Promise<void> {
  await manager.query(
    `INSERT INTO contribution_message_images
      (image_uuid, contribution_message_id, width, height, image, mime_type)
      VALUES (?, ?, ?, ?, ?, ?)`,
    [
      Buffer.from(row.imageUuid.bytes),
      row.contributionMessageId,
      row.width,
      row.height,
      row.image,
      row.mimeType,
    ],
  )
}
