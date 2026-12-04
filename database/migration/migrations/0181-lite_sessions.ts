// AI-GENERATED — not an architecture reference
// "Angemeldet bleiben" (LiteLogin, Bernd 04.12.2026): a second, long-lived sign-in of one device
// that reaches only the harmless part of the wallet (backend/src/auth/LITE_RIGHTS.ts). One row per
// device that signed in with the box ticked:
//
//   user_id       whose sign-in it is.
//   token_hash    SHA-256 of the token the device keeps. The token itself is never stored: a copy
//                 of this table signs nobody in.
//   created_at    when the device signed in.
//   last_used_at  when the member last did something with it; the sign-in ends 30 days after.
//
// Signing out on the device deletes its row; a new password deletes all rows of the member.
// No foreign key, as for the other tables of a member's own things: users are soft-deleted, and
// the auth checker refuses a deleted member anyway.
//
// `IF NOT EXISTS` / `IF EXISTS`: DDL does not roll back, and start.sh has already stopped the
// services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(`
    CREATE TABLE IF NOT EXISTS lite_sessions (
      id int(10) unsigned NOT NULL AUTO_INCREMENT,
      user_id int(10) unsigned NOT NULL,
      token_hash binary(32) NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      last_used_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY lite_sessions_token_hash_unique (token_hash),
      KEY lite_sessions_user_id_idx (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`)
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('DROP TABLE IF EXISTS lite_sessions;')
}
