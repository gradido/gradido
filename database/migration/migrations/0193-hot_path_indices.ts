// AI-GENERATED — not an architecture reference
// Indices for lists and lookups that read far more rows than they show, measured on seed size S
// with a million contributions:
// - contributions (contribution_status, created_at): the moderation's list of one status
// - contributions (created_at): the community's list, and the moderation's list of every status
// - contributions (deleted_at, created_at, confirmed_at, denied_at): the count beside the
//   community's list, answered from the index alone
// - transactions (user_id, balance_date): a member's last booking and newest page. It begins with
//   user_id, so it takes the place of the index on user_id alone.
// - transaction_links (code): the page a link opens. Not unique: nothing has enforced that so far.
// Three indices go, each the beginning of another one:
// - transaction_links (userId): idx_user_id_valid_until (userId, validUntil, id)
// - contribution_creation_groups (contribution_id): uniq_contribution_creation_group
//   (contribution_id, creation_group_id)
// - user_creation_groups (user_id): uniq_user_creation_group (user_id, creation_group_id)
//
// `IF NOT EXISTS` / `IF EXISTS`: DDL does not roll back, so a run that stopped can be started again.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(`
    ALTER TABLE contributions
      ADD INDEX IF NOT EXISTS idx_contributions_status_created (contribution_status, created_at),
      ADD INDEX IF NOT EXISTS idx_contributions_created_at (created_at),
      ADD INDEX IF NOT EXISTS idx_contributions_community_count (deleted_at, created_at, confirmed_at, denied_at);`)
  await queryFn(`
    ALTER TABLE transactions
      ADD INDEX IF NOT EXISTS idx_transactions_user_balance_date (user_id, balance_date),
      DROP INDEX IF EXISTS user_id;`)
  await queryFn(`
    ALTER TABLE transaction_links
      ADD INDEX IF NOT EXISTS idx_transaction_links_code (code),
      DROP INDEX IF EXISTS idx_userId;`)
  await queryFn(
    'DROP INDEX IF EXISTS idx_ccg_contribution_id ON contribution_creation_groups;',
  )
  await queryFn('DROP INDEX IF EXISTS idx_ucg_user_id ON user_creation_groups;')
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'CREATE INDEX IF NOT EXISTS idx_ucg_user_id ON user_creation_groups (user_id);',
  )
  await queryFn(
    'CREATE INDEX IF NOT EXISTS idx_ccg_contribution_id ON contribution_creation_groups (contribution_id);',
  )
  await queryFn(`
    ALTER TABLE transaction_links
      ADD INDEX IF NOT EXISTS idx_userId (userId),
      DROP INDEX IF EXISTS idx_transaction_links_code;`)
  await queryFn(`
    ALTER TABLE transactions
      ADD INDEX IF NOT EXISTS user_id (user_id),
      DROP INDEX IF EXISTS idx_transactions_user_balance_date;`)
  await queryFn(`
    ALTER TABLE contributions
      DROP INDEX IF EXISTS idx_contributions_community_count,
      DROP INDEX IF EXISTS idx_contributions_created_at,
      DROP INDEX IF EXISTS idx_contributions_status_created;`)
}
