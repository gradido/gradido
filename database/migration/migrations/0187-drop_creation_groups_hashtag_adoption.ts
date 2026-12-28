// AI-GENERATED — not an architecture reference
// Taking the hashtags that predate the group field over into real links (0109) was a changeover
// aid, removed now that every group has been looked at. Only its two columns are left: when a
// group was looked at, and how many contributions that run linked. Nothing reads them any more.
// The links themselves stay, in contribution_creation_groups.
//
// The downgrade brings the columns back empty, as 0109 made them: every group "never looked at".
//
// `IF [NOT] EXISTS`: DDL does not roll back, so a run that stopped can be started again.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `creation_groups` DROP COLUMN IF EXISTS `hashtags_adopted_count`, DROP COLUMN IF EXISTS `hashtags_adopted_at`;',
  )
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `creation_groups` ADD COLUMN IF NOT EXISTS `hashtags_adopted_at` datetime(3) NULL DEFAULT NULL, ADD COLUMN IF NOT EXISTS `hashtags_adopted_count` int unsigned NULL DEFAULT NULL;',
  )
}
