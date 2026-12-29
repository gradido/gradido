// AI-GENERATED — not an architecture reference
import { and, eq, ne, or } from 'drizzle-orm'
import { Uuid } from 'shared'
import { DrizzleTransaction, drizzleDb } from '../AppDatabase'
import {
  SupportTicketImageInsert,
  SupportTicketMessageType,
  SupportTicketStatus,
  supportTicketImagesTable,
  supportTicketMessagesTable,
  supportTicketsTable,
} from '../schemas/drizzle.schema'
import { supportTicketImageOfMessage } from './supportTicketMessages'
import { IMAGE_OF_THE_REQUEST, SupportTicketScope, supportTicketsInScope } from './supportTickets'

/**
 * Files the picture of a request (no `supportTicketMessageId`) or of a message, in the
 * transaction that files its words: they are there together or not at all.
 */
export async function dbInsertSupportTicketImage(
  row: SupportTicketImageInsert,
  tx: DrizzleTransaction,
): Promise<void> {
  await tx.insert(supportTicketImagesTable).values(row)
}

/**
 * A picture for the member who asked: of the words of their own request, or of a DIALOG message of
 * its thread, which a deleted request shows no more. ⛔ Null for everything else alike -- no such
 * picture, another member's request, a note of the moderation --, and the rule stands here, where
 * no caller can forget it.
 */
export async function dbSelectSupportTicketImageOfOwner(
  imageUuid: Uuid,
  ownerId: number,
): Promise<Buffer | null> {
  const [row] = await drizzleDb()
    .select({ image: supportTicketImagesTable.image })
    .from(supportTicketImagesTable)
    .innerJoin(
      supportTicketsTable,
      and(
        eq(supportTicketsTable.id, supportTicketImagesTable.supportTicketId),
        eq(supportTicketsTable.userId, ownerId),
      ),
    )
    .leftJoin(supportTicketMessagesTable, supportTicketImageOfMessage)
    .where(
      and(
        eq(supportTicketImagesTable.imageUuid, imageUuid),
        or(
          eq(supportTicketImagesTable.supportTicketMessageId, IMAGE_OF_THE_REQUEST),
          and(
            eq(supportTicketMessagesTable.type, SupportTicketMessageType.DIALOG),
            ne(supportTicketsTable.status, SupportTicketStatus.DELETED),
          ),
        ),
      ),
    )
  return row?.image ?? null
}

/**
 * A picture for a moderator: of a request their scope reaches, its words and its whole thread, the
 * notes among it. Of their own request only that of its words, which stands in the list: its
 * thread is not theirs to read as a moderator, and the notes on it are the moderation's. Null for
 * everything else alike.
 */
export async function dbSelectSupportTicketImageInScope(
  imageUuid: Uuid,
  scope: SupportTicketScope,
  moderatorId: number,
): Promise<Buffer | null> {
  const [row] = await drizzleDb()
    .select({ image: supportTicketImagesTable.image })
    .from(supportTicketImagesTable)
    .innerJoin(
      supportTicketsTable,
      eq(supportTicketsTable.id, supportTicketImagesTable.supportTicketId),
    )
    .where(
      and(
        eq(supportTicketImagesTable.imageUuid, imageUuid),
        supportTicketsInScope(scope),
        or(
          eq(supportTicketImagesTable.supportTicketMessageId, IMAGE_OF_THE_REQUEST),
          ne(supportTicketsTable.userId, moderatorId),
        ),
      ),
    )
  return row?.image ?? null
}
