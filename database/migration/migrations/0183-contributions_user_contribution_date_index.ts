// AI-GENERATED — not an architecture reference
// What a member can still create is asked by contribution_date: three months out of all the years
// they have been contributing. idx_contributions_user_created finds the member, but every one of
// their contributions had to be read from the table to look at its date.
//
// `IF NOT EXISTS` / `IF EXISTS`: DDL does not roll back, so a run that stopped can be started again.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'CREATE INDEX IF NOT EXISTS idx_contributions_user_contribution_date ON contributions (user_id, contribution_date);',
  )
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('DROP INDEX IF EXISTS idx_contributions_user_contribution_date ON contributions;')
}
