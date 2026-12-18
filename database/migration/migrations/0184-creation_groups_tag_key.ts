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
  if (groups.length > 0) {
    // The new rule is finer than the collation, so the unique key on tag left nothing to collide.
    // Checked anyway: a raw duplicate key error would not say which groups.
    const byKey = new Map<string, string[]>()
    for (const { tag } of groups) {
      byKey.set(tagKey(tag), [...(byKey.get(tagKey(tag)) ?? []), tag])
    }
    const clashes = [...byKey.values()].filter((tags) => tags.length > 1)
    if (clashes.length > 0) {
      throw new Error(
        `creation groups with the same tag_key: ${clashes.map((tags) => tags.join(' / ')).join(', ')}`,
      )
    }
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
