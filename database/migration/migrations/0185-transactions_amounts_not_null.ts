// AI-GENERATED — not an architecture reference
// Every booking has a type, an amount, a balance and a decay, and the entities have always said so.
// The columns lost their NOT NULL when migrations 0027 to 0029 and 0100 renamed and replaced them.
//
// `pending_transactions` goes along: a settled pending row is copied into `transactions` as it is.
const TABLES = ['transactions', 'pending_transactions']
const COLUMNS = ['type_id', 'amount_gdd4', 'balance_gdd4', 'decay_gdd4', 'decay_calculation_type']

// Without strict mode the server would turn a NULL into 0 in silence, and a balance of 0 is money
// lost. So a row with a NULL stops the migration before anything is changed.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  for (const table of TABLES) {
    const rows: { id: number }[] = await queryFn(
      `SELECT id FROM ${table} WHERE ${COLUMNS.map((column) => `${column} IS NULL`).join(' OR ')} LIMIT 10;`,
    )
    if (rows.length > 0) {
      throw new Error(
        `${table} has rows with NULL in one of ${COLUMNS.join(', ')}, first ids: ${rows.map(({ id }) => id).join(', ')}`,
      )
    }
  }
  for (const table of TABLES) {
    await queryFn(`
      ALTER TABLE ${table}
        MODIFY type_id int unsigned NOT NULL,
        MODIFY amount_gdd4 bigint NOT NULL,
        MODIFY balance_gdd4 bigint NOT NULL,
        MODIFY decay_gdd4 bigint NOT NULL,
        MODIFY decay_calculation_type int unsigned NOT NULL DEFAULT 0;`)
  }
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  for (const table of TABLES) {
    await queryFn(`
      ALTER TABLE ${table}
        MODIFY type_id int unsigned DEFAULT NULL,
        MODIFY amount_gdd4 bigint DEFAULT NULL,
        MODIFY balance_gdd4 bigint DEFAULT NULL,
        MODIFY decay_gdd4 bigint DEFAULT NULL,
        MODIFY decay_calculation_type int unsigned DEFAULT 0;`)
  }
}
