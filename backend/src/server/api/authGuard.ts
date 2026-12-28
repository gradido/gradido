import { dbFindLiteSession, dbTouchLiteSession, LiteSession, usersRepro } from 'database'
import { AuthError, AuthErrorType, isLiteToken, Result, Uuid } from 'shared'
import { verifyOrRenew } from '@/auth/JWT'
import { LITE_RIGHTS } from '@/auth/LITE_RIGHTS'
import {
  liteRole,
  liteSessionNeedsTouch,
  liteSessionUsedSince,
  liteTokenHash,
} from '@/auth/LiteSession'
import { RESTRICTED_FOR_PROJECT_ACCOUNT } from '@/auth/RESTRICTED_FOR_PROJECT_ACCOUNT'
import { RESTRICTED_WHILE_UNCONFIRMED } from '@/auth/RESTRICTED_WHILE_UNCONFIRMED'
import { RIGHTS, rightsSet } from '@/auth/RIGHTS'
import { roleOfHolder } from '@/auth/ROLES'
import { Role } from '@/auth/Role'
import { isConfirmationOverdue } from '@/data/EmailConfirmation.logic'

/**
 * The check behind `{ rights: [...] }` of the REST routes (shared/src/api): the session token has
 * to verify, its member to be one of this community, and the role of their role row to hold every
 * right (roleOfHolder, as isAuthorized). Else null, a 401. It passes the member (id, gradidoId,
 * role), and with `renewToken` the token's successor.
 *
 * A device's long-lived sign-in ("Angemeldet bleiben", LiteSession.ts) reaches a route as it
 * reaches a resolver: with the rights of LITE_RIGHTS only -- a right the member holds beyond them
 * is answered with PASSWORD_CONFIRMATION_REQUIRED, as isAuthorized does --, and a request of the
 * member counts as a use of it, one with `renewToken` false does not.
 *
 * Cheaper than isAuthorized on purpose: one query for the role, which also says whether the
 * member may create (a project account may not: RESTRICTED_FOR_PROJECT_ACCOUNT, Forbidden) and
 * whether their address is confirmed in time (else RESTRICTED_WHILE_UNCONFIRMED, Forbidden). Not
 * covered: the dlt-connector. A route with a right that does not exist fails when it is defined:
 * the routes name theirs as text.
 */
export function authGuard(rightNames: string[]) {
  const unknown = rightNames.filter((rightName) => !rightsSet.has(rightName))
  if (unknown.length) {
    throw new Error(`authGuard knows no right ${unknown.join(', ')}`)
  }
  const rights = rightNames as RIGHTS[]
  const needsConfirmedAddress = rights.some((right) => RESTRICTED_WHILE_UNCONFIRMED.includes(right))
  const createsValue = rights.some((right) => RESTRICTED_FOR_PROJECT_ACCOUNT.includes(right))
  // TODO: different result type like revoked, invalid, wrong right
  return async (
    token: string | undefined,
    renewToken: boolean,
  ): Promise<
    Result<
      { member: { id: number; gradidoId: Uuid; role: Role }; renewedToken?: string },
      AuthError
    >
  > => {
    if (!token) {
      return { success: false, error: new AuthError(AuthErrorType.Unauthorized) }
    }
    const now = new Date()
    let gradidoId: Uuid
    let successor: string | undefined
    let liteSession: LiteSession | undefined
    if (isLiteToken(token)) {
      const foundLiteSession = await dbFindLiteSession(
        liteTokenHash(token),
        liteSessionUsedSince(now),
      )
      if (!foundLiteSession.success) {
        return { success: false, error: new AuthError(AuthErrorType.Unauthorized) }
      }
      liteSession = foundLiteSession.value
      gradidoId = liteSession.gradidoId
    } else {
      const tokenResult = verifyOrRenew(token, renewToken)
      if (!tokenResult.success) {
        return tokenResult
      }
      if (tokenResult.value.subject === 'dlt-connector') {
        return { success: false, error: new AuthError(AuthErrorType.Unauthorized) }
      }
      successor = tokenResult.value.token
      gradidoId = tokenResult.value.subject
    }
    const member = await usersRepro().authUserByGradidoId(gradidoId)
    if (!member) {
      // missing member means gradido id in token is invalid or member was deleted
      return { success: false, error: new AuthError(AuthErrorType.Unauthorized) }
    }
    const holderRole = roleOfHolder(member)
    const role = liteSession ? liteRole(holderRole) : holderRole
    // a right the member holds and this sign-in leaves to the password: the wallet asks for it
    if (
      liteSession &&
      !rights.every((right) => LITE_RIGHTS.has(right)) &&
      rights.every((right) => holderRole.hasRight(right))
    ) {
      return { success: false, error: new AuthError(AuthErrorType.PasswordConfirmationRequired) }
    }
    if (
      !rights.every((right) => role.hasRight(right)) ||
      (createsValue && !member.creationAllowed) ||
      (needsConfirmedAddress &&
        !member.emailChecked &&
        isConfirmationOverdue(member.createdAt, now))
    ) {
      return { success: false, error: new AuthError(AuthErrorType.Forbidden) }
    }
    if (liteSession && renewToken && liteSessionNeedsTouch(liteSession.lastUsedAt, now)) {
      await dbTouchLiteSession(liteSession.id, now)
    }
    // the successor only once the rights hold, as isAuthorized does
    return {
      success: true,
      value: { member: { id: member.id, gradidoId, role }, renewedToken: successor },
    }
  }
}
