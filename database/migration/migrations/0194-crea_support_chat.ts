// AI-GENERATED — not an architecture reference
// Crea in the support (Support-Anfragen C1): the chat window on the admin's support page.
//
// `creachat_threads.kind`: which of Crea's two chats a conversation belongs to -- `moderation` on
// the contributions page, `support` on the support page. Each page takes up its own. The threads
// that are there are the moderation's.
//
// `crea_support_rules`: the community's own rules for Crea's support letters, which an administrator
// writes in Crea's settings. Every save is a row of its own, and the newest one counts: nothing that
// was written is lost.
//
//   based_on    the row the writer had before them, 0 for the first. UNIQUE: of two
//               administrators who began with the same text, the second is refused instead of
//               overwriting the first.
//   created_by  the administrator who saved it.
//
// `IF NOT EXISTS` / `IF EXISTS`: DDL does not roll back, and start.sh has already stopped the
// services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    "ALTER TABLE creachat_threads ADD COLUMN IF NOT EXISTS kind varchar(16) NOT NULL DEFAULT 'moderation' AFTER user_id;",
  )
  await queryFn(`
    CREATE TABLE IF NOT EXISTS crea_support_rules (
      id int(10) unsigned NOT NULL AUTO_INCREMENT,
      text longtext NOT NULL,
      based_on int(10) unsigned NOT NULL,
      created_by int(10) unsigned NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY crea_support_rules_based_on_unique (based_on)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`)
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('DROP TABLE IF EXISTS crea_support_rules;')
  await queryFn('ALTER TABLE creachat_threads DROP COLUMN IF EXISTS kind;')
}
