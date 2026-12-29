// AI-GENERATED — not an architecture reference
// A contribution carries a picture and a link to files beside its words, as a support request does
// -- beside them and not in them: the words stand in the community's list, which every member reads.
//
//   contributions.file_link  the link, for the member and the moderation.
//   contribution_images      in place of `contribution_message_images` (0190), in the form of
//                            `support_ticket_images` (0189): `contribution_message_id` is 0 for the
//                            picture of the contribution itself, and not NULL, so that the unique
//                            key holds there as well: one picture for each.
//
// The pictures filed since 0190 move over. `IF NOT EXISTS` and `INSERT IGNORE`: DDL does not roll
// back, and start.sh has already stopped the services. Going down loses the links and the pictures
// of the contributions themselves: 0190 has no place for them.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `contributions` ADD COLUMN IF NOT EXISTS `file_link` varchar(512) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL;',
  )
  await queryFn(`
    CREATE TABLE IF NOT EXISTS contribution_images (
      id int(10) unsigned NOT NULL AUTO_INCREMENT,
      image_uuid binary(16) NOT NULL,
      contribution_id int(10) unsigned NOT NULL,
      contribution_message_id int(10) unsigned NOT NULL DEFAULT 0,
      width smallint(5) unsigned NOT NULL,
      height smallint(5) unsigned NOT NULL,
      image mediumblob NOT NULL,
      mime_type varchar(32) NOT NULL,
      created_at datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY contribution_images_image_uuid_unique (image_uuid),
      UNIQUE KEY contribution_images_contribution_message_unique
        (contribution_id, contribution_message_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`)
  await queryFn(`
    INSERT IGNORE INTO contribution_images
      (image_uuid, contribution_id, contribution_message_id, width, height, image, mime_type, created_at)
    SELECT i.image_uuid, m.contribution_id, m.id, i.width, i.height, i.image, i.mime_type, i.created_at
    FROM contribution_message_images i
    INNER JOIN contribution_messages m ON m.id = i.contribution_message_id;`)
  // last: what stops before it runs again from the start
  await queryFn('DROP TABLE contribution_message_images;')
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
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
  await queryFn(`
    INSERT IGNORE INTO contribution_message_images
      (image_uuid, contribution_message_id, width, height, image, mime_type, created_at)
    SELECT image_uuid, contribution_message_id, width, height, image, mime_type, created_at
    FROM contribution_images
    WHERE contribution_message_id > 0;`)
  await queryFn('ALTER TABLE `contributions` DROP COLUMN IF EXISTS `file_link`;')
  // last: what stops before it runs again from the start
  await queryFn('DROP TABLE contribution_images;')
}
