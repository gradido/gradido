// AI-GENERATED — not an architecture reference
import { desc, eq } from 'drizzle-orm'
import { VoidResult } from 'shared'
import { drizzleDb } from '../AppDatabase'
import { DBInsertFailed } from '../errorTypes'
import {
  CreaSupportRulesInsert,
  creaSupportRulesTable,
  usersTable,
} from '../schemas/drizzle.schema'

/** The rules in force, the newest row, with who saved them; undefined while there are none. */
export async function dbSelectNewestCreaSupportRules() {
  const rows = await drizzleDb()
    .select({
      id: creaSupportRulesTable.id,
      text: creaSupportRulesTable.text,
      createdAt: creaSupportRulesTable.createdAt,
      createdByAlias: usersTable.alias,
    })
    .from(creaSupportRulesTable)
    .leftJoin(usersTable, eq(usersTable.id, creaSupportRulesTable.createdBy))
    .orderBy(desc(creaSupportRulesTable.id))
    .limit(1)
  return rows.at(0)
}

/**
 * Saves the rules as a new row. Refused where the row they are based on has a successor already:
 * somebody else saved in between (the unique key on `based_on`).
 */
export async function dbInsertCreaSupportRules(
  row: CreaSupportRulesInsert,
): Promise<VoidResult<DBInsertFailed<CreaSupportRulesInsert>>> {
  const [result] = await drizzleDb().insert(creaSupportRulesTable).ignore().values(row)
  return result.affectedRows === 1
    ? { success: true }
    : { success: false, error: new DBInsertFailed('crea_support_rules', row) }
}
