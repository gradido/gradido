// AI-GENERATED — not an architecture reference
// Whether what waits unread in a conversation counts in the member's number at "Chat" -- in the
// menu, on the app's icon and at their face in the admin. The member's own choice, beside
// `muted_at`, which is about the mails: a group one is only on the edge of may keep its
// announcements by mail and still not raise the number.
//
// DEFAULT 1: every conversation counts until the member says otherwise, a muted one too. NOT NULL:
// it counts or it does not.
//
// `IF NOT EXISTS`: DDL does not roll back, and start.sh has already stopped the services.
export async function upgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn(
    'ALTER TABLE `chat_conversation_members` ADD COLUMN IF NOT EXISTS `counts_in_menu` tinyint(1) NOT NULL DEFAULT 1 AFTER `muted_at`;',
  )
}

export async function downgrade(queryFn: (query: string, values?: any[]) => Promise<Array<any>>) {
  await queryFn('ALTER TABLE `chat_conversation_members` DROP COLUMN IF EXISTS `counts_in_menu`;')
}
