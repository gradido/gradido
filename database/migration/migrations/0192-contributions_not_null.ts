// AI-GENERATED — not an architecture reference
// Every contribution has a member, a time it was filed, a date and an amount, and the entity has
// always said so. The columns allow NULL all the same.
const COLUMNS = ['user_id', 'created_at', 'contribution_date', 'amount_gdd4']

// Without strict mode the server would turn a NULL into 0 in silence. So a row with a NULL stops the
// migration before anything is changed.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  const rows: { id: number }[] = await queryFn(
    `SELECT id FROM contributions WHERE ${COLUMNS.map((column) => `${column} IS NULL`).join(' OR ')} LIMIT 10;`,
  )
  if (rows.length > 0) {
    throw new Error(
      `contributions has rows with NULL in one of ${COLUMNS.join(', ')}, first ids: ${rows.map(({ id }) => id).join(', ')}`,
    )
  }
  await queryFn(`
    ALTER TABLE contributions
      MODIFY user_id int unsigned NOT NULL,
      MODIFY created_at datetime NOT NULL DEFAULT current_timestamp(),
      MODIFY contribution_date datetime NOT NULL,
      MODIFY amount_gdd4 bigint NOT NULL;`)
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(`
    ALTER TABLE contributions
      MODIFY user_id int unsigned DEFAULT NULL,
      MODIFY created_at datetime DEFAULT current_timestamp(),
      MODIFY contribution_date datetime DEFAULT NULL,
      MODIFY amount_gdd4 bigint DEFAULT NULL;`)
}
