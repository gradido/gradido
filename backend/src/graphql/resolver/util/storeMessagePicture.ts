// AI-GENERATED — not an architecture reference
import { databaseErrorCode } from 'core'
import { dbInsertContributionMessageImage } from 'database'
import { EntityManager } from 'typeorm'
import type { MessagePicture } from './messagePicture'

/**
 * Files the picture of a contribution's message in the transaction that files the message. What
 * the database throws carries the picture, and the caller logs what it catches: only its code goes
 * on.
 */
export async function storeMessagePicture(
  picture: MessagePicture,
  contributionMessageId: number,
  manager: EntityManager,
): Promise<void> {
  try {
    await dbInsertContributionMessageImage(
      { ...picture, contributionMessageId, mimeType: 'image/jpeg' },
      manager,
    )
  } catch (error) {
    throw new Error(`picture not stored (${databaseErrorCode(error)})`)
  }
}
