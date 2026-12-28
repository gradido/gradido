// AI-GENERATED — not an architecture reference
import { dbFindUserWithContactById } from 'database'
import { AccountSettingsResult } from 'shared'
import { pendingEmailChangeOf } from '@/graphql/resolver/EmailChangeResolver'
import { aliasStatusOf } from '@/graphql/resolver/UserResolver'

/**
 * GET /api/account-settings: the address in force, and what the GraphQL queries
 * `pendingEmailChange` and `aliasStatus` say.
 */
export async function accountSettings({ id }: { id: number }): Promise<AccountSettingsResult> {
  const user = await dbFindUserWithContactById(id)
  if (!user) {
    throw new Error(`no member ${id}`)
  }
  const [pendingEmailChange, aliasStatus] = await Promise.all([
    pendingEmailChangeOf(id),
    aliasStatusOf(user),
  ])
  return { email: user.emailContact.email, pendingEmailChange, aliasStatus }
}
