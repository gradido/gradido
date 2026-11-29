// AI-GENERATED — not an architecture reference
import { transactionListSchema } from '@/data/Transaction.schema'
import { transactionList } from '@/graphql/transactions'
import { Resource } from './Resource'

/** The member's balance in GDD and GDT: the answer to the booking list (todo.md, step 4). */
export const balance = new Resource(transactionList, transactionListSchema)
