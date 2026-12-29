// AI-GENERATED — not an architecture reference
// `contribution_message_images`: a picture in the thread of a contribution -- with a message of
// the member or the moderation, or with a note. In the form of `support_ticket_images` (0189): the
// bytes in a mediumblob, always image/jpeg, encoded by this server, with the size it has.
//
//   image_uuid               what wallet and admin fetch the picture by; UNIQUE.
//   contribution_message_id  the message it goes with; UNIQUE: one picture a message.
//
// An empty table and nothing else. `IF NOT EXISTS`: DDL does not roll back, and start.sh has
// already stopped the services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(`
    CREATE TABLE IF NOT EXISTS contribution_message_images (
      id int(10) unsigned NOT NULL AUTO_INCREMENT,
      image_uuid binary(16) NOT NULL,
      contribution_message_id int(10) unsigned NOT NULL,
      width smallint(5) unsigned NOT NULL,
      height smallint(5) unsigned NOT NULL,
      image mediumblob NOT NULL,
      mime_type varchar(32) NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY contribution_message_images_image_uuid_unique (image_uuid),
      UNIQUE KEY contribution_message_images_message_id_unique (contribution_message_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`)
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('DROP TABLE IF EXISTS contribution_message_images;')
}
