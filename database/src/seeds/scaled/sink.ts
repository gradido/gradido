// AI-GENERATED — not an architecture reference
import { dbInsertChatConversationMemberRows } from '../../queries/chatConversationMembers'
import { dbInsertChatConversations } from '../../queries/chatConversations'
import { dbInsertChatMessages } from '../../queries/chatMessages'
import { dbInsertContributionCreationGroupRows } from '../../queries/contributionCreationGroups'
import { dbInsertContributionMessages } from '../../queries/contributionMessages'
import { dbInsertContributions } from '../../queries/contributions'
import { dbInsertDltTransactions } from '../../queries/dltTransactions'
import { dbInsertEvents } from '../../queries/events'
import { dbInsertTransactionLinks } from '../../queries/transactionLinks'
import { dbInsertTransactionReactions } from '../../queries/transactionReactions'
import { dbInsertTransactions } from '../../queries/transactions'
import { dbInsertFavorites } from '../../queries/userFavorites'
import { SEED_BATCH_SIZE } from '../factory/batchSize'

/** Rows of one table, written SEED_BATCH_SIZE at a time. */
class BatchedRows<T> {
  private rows: T[] = []
  written = 0

  constructor(private readonly write: (rows: T[]) => Promise<unknown>) {}

  async add(row: T): Promise<void> {
    this.rows.push(row)
    if (this.rows.length >= SEED_BATCH_SIZE) {
      await this.flush()
    }
  }

  async flush(): Promise<void> {
    if (this.rows.length === 0) {
      return
    }
    const rows = this.rows
    this.rows = []
    await this.write(rows)
    this.written += rows.length
  }
}

/**
 * Where seed size S puts its rows. Each table is written in batches as it fills, without a
 * transaction around all of them: S is gigabytes, the seed empties the database before it starts,
 * so a run that breaks off is simply run again.
 */
export function newScaledRowSink() {
  return {
    contributions: new BatchedRows(dbInsertContributions),
    contributionCreationGroups: new BatchedRows(dbInsertContributionCreationGroupRows),
    contributionMessages: new BatchedRows(dbInsertContributionMessages),
    transactions: new BatchedRows(dbInsertTransactions),
    transactionReactions: new BatchedRows(dbInsertTransactionReactions),
    transactionLinks: new BatchedRows(dbInsertTransactionLinks),
    events: new BatchedRows(dbInsertEvents),
    dltTransactions: new BatchedRows(dbInsertDltTransactions),
    chatConversations: new BatchedRows(dbInsertChatConversations),
    chatConversationMembers: new BatchedRows(dbInsertChatConversationMemberRows),
    chatMessages: new BatchedRows(dbInsertChatMessages),
    favorites: new BatchedRows(dbInsertFavorites),
  }
}

export type ScaledRowSink = ReturnType<typeof newScaledRowSink>

export async function flushScaledRowSink(sink: ScaledRowSink): Promise<void> {
  for (const rows of Object.values(sink)) {
    await rows.flush()
  }
}

/** Rows written per table, for the log. */
export function scaledRowCounts(sink: ScaledRowSink): Record<string, number> {
  return Object.fromEntries(Object.entries(sink).map(([table, rows]) => [table, rows.written]))
}
