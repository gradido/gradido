// AI-GENERATED — not an architecture reference
// The tick at a support request, "the support may look at my matching": with it, a moderator who
// handles the request opens the member's map to look at, as long as the request is not closed.
//
// DEFAULT 0, also for the requests that are there: nobody allowed it before they were asked.
//
// `IF NOT EXISTS`: DDL does not roll back, and start.sh has already stopped the services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `support_tickets` ADD COLUMN IF NOT EXISTS `matching_visible` tinyint(1) NOT NULL DEFAULT 0 AFTER `status`;',
  )
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('ALTER TABLE `support_tickets` DROP COLUMN IF EXISTS `matching_visible`;')
}
