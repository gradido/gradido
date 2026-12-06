import { usersRepro } from 'database'
import { decode, renew } from '@/auth/JWT'
import { RESTRICTED_FOR_PROJECT_ACCOUNT } from '@/auth/RESTRICTED_FOR_PROJECT_ACCOUNT'
import { RESTRICTED_WHILE_UNCONFIRMED } from '@/auth/RESTRICTED_WHILE_UNCONFIRMED'
import { RIGHTS, rightsSet } from '@/auth/RIGHTS'
import { roleOfHolder } from '@/auth/ROLES'

/**
 * The check behind `{ rights: [...] }` of the REST routes (shared/src/api): the session token has
 * to verify, its member to be one of this community, and the role of their role row to hold every
 * right (roleOfHolder, as isAuthorized). Else null, a 401. It passes the member (id, gradidoId,
 * role), and with `renewToken` the token's successor.
 *
 * Cheaper than isAuthorized on purpose: one query for the role. Not covered: the dlt-connector,
 * and the two deny-lists isAuthorized lays over the role, which need the address and the account
 * loaded -- a route asking for such a right fails when it is defined, as one with a right that
 * does not exist: the routes name theirs as text.
 */
export function authGuard(rightNames: string[], renewToken: boolean) {
  const unknown = rightNames.filter((rightName) => !rightsSet.has(rightName))
  if (unknown.length) {
    throw new Error(`authGuard knows no right ${unknown.join(', ')}`)
  }
  const rights = rightNames as RIGHTS[]
  const restricted = rights.filter(
    (right) =>
      RESTRICTED_WHILE_UNCONFIRMED.includes(right) ||
      RESTRICTED_FOR_PROJECT_ACCOUNT.includes(right),
  )
  if (restricted.length) {
    throw new Error(`authGuard does not check the restrictions of ${restricted.join(', ')}`)
  }
  return async (token: string | undefined) => {
    let gradidoId: string | null = null
    let successor: string | undefined
    if (token && renewToken) {
      const renewed = renew(token)
      if (renewed.success) {
        gradidoId = renewed.value.subject
        successor = renewed.value.token
      }
    } else if (token) {
      gradidoId = decode(token)
    }
    const member = gradidoId && (await usersRepro().roleByGradidoId(gradidoId))
    if (!member) {
      return null
    }
    const role = roleOfHolder(member)
    if (!rights.every((right) => role.hasRight(right))) {
      return null
    }
    // the successor only once the rights hold, as isAuthorized does
    return { member: { id: member.id, gradidoId: gradidoId as string, role }, token: successor }
  }
}
