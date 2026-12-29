// AI-GENERATED — not an architecture reference
import { databaseErrorCode } from 'core'
import { dbInsertContributionImage } from 'database'
import { EntityManager } from 'typeorm'
import type { MessagePicture } from './messagePicture'

/**
 * Files the picture of a contribution, or of a message of its thread, in the transaction that files
 * its words. What the database throws carries the picture, and the caller logs what it catches:
 * only its code goes on.
 */
export async function storeContributionPicture(
  picture: MessagePicture,
  of: { contributionId: number; contributionMessageId?: number },
  manager: EntityManager,
): Promise<void> {
  try {
    await dbInsertContributionImage({ ...picture, ...of, mimeType: 'image/jpeg' }, manager)
  } catch (error) {
    throw new Error(`picture not stored (${databaseErrorCode(error)})`)
  }
}
