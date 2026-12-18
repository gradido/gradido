// AI-GENERATED — not an architecture reference
// Which tags are the same group was decided by the collation of creation_groups.tag
// (utf8mb4_unicode_ci): it ignores accents as well as case, so "Bär" and "Bar", "año" and "ano"
// could not both exist, and nothing outside MySQL could tell what it would call equal. From here
// tag_key decides, as creationGroupTagKey in shared forms it: case does not count, accents do.
// tag keeps what the admin typed, for reading.
//
// Frozen copy of the rule, so a later change in shared cannot change this migration.
function tagKey(tag: string): string {
  return tag.toLowerCase().normalize('NFC')
}

// `IF [NOT] EXISTS`: DDL does not roll back, so a run that stopped can be started again.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `creation_groups` ADD COLUMN IF NOT EXISTS `tag_key` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `tag`;',
  )
  const groups: { id: number; tag: string }[] = await queryFn('SELECT id, tag FROM creation_groups;')
  // creation_groups stays small (admins create its rows by hand): one statement, no batches
  if (groups.length > 0) {
    await queryFn(
      `UPDATE creation_groups SET tag_key = CASE id ${groups.map(() => 'WHEN ? THEN ?').join(' ')} END;`,
      groups.flatMap(({ id, tag }) => [id, tagKey(tag)]),
    )
  }
  await queryFn(
    'ALTER TABLE `creation_groups` MODIFY `tag_key` varchar(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL;',
  )
  await queryFn('ALTER TABLE `creation_groups` DROP INDEX IF EXISTS `uniq_creation_groups_tag`;')
  await queryFn(
    'ALTER TABLE `creation_groups` ADD UNIQUE INDEX IF NOT EXISTS `uniq_creation_groups_tag_key` (`tag_key`);',
  )
}

// Fails on the unique key where two groups now differ only in their accents ("Bär", "Bar"): the
// collation calls them one. They have to be renamed by hand first.
export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `creation_groups` ADD UNIQUE INDEX IF NOT EXISTS `uniq_creation_groups_tag` (`tag`);',
  )
  await queryFn('ALTER TABLE `creation_groups` DROP INDEX IF EXISTS `uniq_creation_groups_tag_key`;')
  await queryFn('ALTER TABLE `creation_groups` DROP COLUMN IF EXISTS `tag_key`;')
}
