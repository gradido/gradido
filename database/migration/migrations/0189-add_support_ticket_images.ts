// AI-GENERATED — not an architecture reference
// `support_ticket_images`: a picture in a support request -- with the words the member files it
// with, or with a message or a note of its thread. In the form of `chat_message_images` (0146):
// the bytes in a mediumblob, always image/jpeg, encoded by this server, with the size it has.
//
//   image_uuid                 what wallet and admin fetch the picture by; UNIQUE.
//   support_ticket_id          the request.
//   support_ticket_message_id  the message of its thread; 0 for the words of the request itself.
//                              0 and not NULL, so that the unique key holds there as well: one
//                              picture for each.
//
// An empty table and nothing else. `IF NOT EXISTS`: DDL does not roll back, and start.sh has
// already stopped the services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(`
    CREATE TABLE IF NOT EXISTS support_ticket_images (
      id int(10) unsigned NOT NULL AUTO_INCREMENT,
      image_uuid binary(16) NOT NULL,
      support_ticket_id int(10) unsigned NOT NULL,
      support_ticket_message_id int(10) unsigned NOT NULL DEFAULT 0,
      width smallint(5) unsigned NOT NULL,
      height smallint(5) unsigned NOT NULL,
      image mediumblob NOT NULL,
      mime_type varchar(32) NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY support_ticket_images_image_uuid_unique (image_uuid),
      UNIQUE KEY support_ticket_images_ticket_message_unique
        (support_ticket_id, support_ticket_message_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`)
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('DROP TABLE IF EXISTS support_ticket_images;')
}
