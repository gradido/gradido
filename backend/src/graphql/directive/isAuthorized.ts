import {
  dbFindLiteSession,
  dbTouchLiteSession,
  fullUserToTypeOrmUser,
  LiteSession,
  usersRepro,
} from 'database'
import { AuthErrorType, isLiteToken, JwtPayloadSubject } from 'shared'
import { AuthChecker } from 'type-graphql'
import { verifyOrRenew } from '@/auth/JWT'
import {
  liteRole,
  liteSessionNeedsTouch,
  liteSessionUsedSince,
  liteTokenHash,
  PASSWORD_CONFIRMATION_REQUIRED,
} from '@/auth/LiteSession'
import { RESTRICTED_FOR_PROJECT_ACCOUNT } from '@/auth/RESTRICTED_FOR_PROJECT_ACCOUNT'
import { RESTRICTED_WHILE_UNCONFIRMED } from '@/auth/RESTRICTED_WHILE_UNCONFIRMED'
import { RIGHTS } from '@/auth/RIGHTS'
import { ROLE_DLT_CONNECTOR, ROLE_UNAUTHORIZED, roleOfHolder } from '@/auth/ROLES'
import { isConfirmationOverdue } from '@/data/EmailConfirmation.logic'
import { Context } from '@/server/context'
import { LogError } from '@/server/LogError'

export const isAuthorized: AuthChecker<Context> = async ({ context }, rights) => {
  context.role = ROLE_UNAUTHORIZED // unauthorized user

  // are all rights inalienable?
  let allInalienable = true
  for (const right of rights) {
    if (!ROLE_UNAUTHORIZED.hasRight(right as RIGHTS)) {
      allInalienable = false
      break
    }
  }
  if (allInalienable) {
    return true
  }

  if (!context.token) {
    throw new LogError('401 Unauthorized')
  }

  // The device's long-lived sign-in ("Angemeldet bleiben", LiteSession.ts) or a session of the
  // usual kind. A sign-in that ended -- signed out, a new password, a month unused -- is refused
  // as a session that ran out is: the wallet signs out.
  const now = new Date()
  let lite: LiteSession | undefined
  let successor: string | undefined
  let subject: JwtPayloadSubject
  if (isLiteToken(context.token)) {
    const found = await dbFindLiteSession(liteTokenHash(context.token), liteSessionUsedSince(now))
    if (!found.success) {
      throw new LogError('403.13 - Client certificate revoked')
    }
    lite = found.value
    subject = lite.gradidoId
  } else {
    const tokenResult = verifyOrRenew(context.token, context.renewSession)
    if (!tokenResult.success) {
      // expired or not to be trusted, both end the session: the clients end it on 403.13 only
      // and take 401 for a missing right
      // TODO: distinct HTTP status codes for each case (#4370)
      if (
        tokenResult.error.type === AuthErrorType.TimedOut ||
        tokenResult.error.type === AuthErrorType.Unauthorized
      ) {
        throw new Error('403.13 - Client certificate revoked')
      } else {
        throw new LogError(`Unknown Auth Error`, tokenResult.error)
      }
    }
    successor = tokenResult.value.token
    subject = tokenResult.value.subject
  }
  context.gradidoID = subject

  // the member's own role, before the long-lived sign-in narrows it
  let holderRole = ROLE_DLT_CONNECTOR
  if (subject !== 'dlt-connector') {
    // TODO - load from database dynamically & admin - maybe encode this in the token to prevent many database requests
    // null for an unknown, deleted or foreign member; a failing database is refused the same
    const fullUser = await usersRepro()
      .findFullUserByGradidoId(subject)
      .catch(() => null)
    if (!fullUser) {
      throw new Error('401 Unauthorized')
    }
    // the entity as long as the resolvers read context.user as one
    const user = fullUserToTypeOrmUser(fullUser)
    context.user = user
    // the role row loaded above: its name, and for a moderator their tick (K6)
    holderRole = roleOfHolder(user.userRole)
  }
  context.role = lite ? liteRole(holderRole) : holderRole

  // check for correct rights. A right the member holds and this sign-in leaves to the password
  // asks for the password: the wallet confirms it and asks again with a session of the usual kind.
  const missingRights = (rights as RIGHTS[]).filter((right) => !context.role?.hasRight(right))
  if (missingRights.length !== 0) {
    throw new Error(
      lite && missingRights.every((right) => holderRole.hasRight(right))
        ? PASSWORD_CONFIRMATION_REQUIRED
        : '401 Unauthorized',
    )
  }

  // EM-013: an account whose address was never confirmed keeps full access for the
  // grace period and is then narrowed down — everything that creates value or acts
  // outward is refused until the address is confirmed; viewing and self-management
  // (including the two ways out: resend and address correction) stay. The reminder
  // modal in the wallet is the visible half; this here is what makes the blockade
  // hold against a bare API call. Pure in-memory check: the user row above already
  // carries the emailContact relation, so no request gains an extra query.
  if (
    context.user?.emailContact &&
    !context.user.emailContact.emailChecked &&
    isConfirmationOverdue(context.user.createdAt)
  ) {
    const refused = (rights as RIGHTS[]).filter((right) =>
      RESTRICTED_WHILE_UNCONFIRMED.includes(right),
    )
    if (refused.length !== 0) {
      throw new Error('401 Unauthorized')
    }
  }

  // ES-021: a project account does not create. Same construction as the block above —
  // a deny-list laid over the role's rights, checked purely in memory: `creation_allowed`
  // is a column on the user row that was loaded above, so no request gains a query.
  // The missing "Create" menu item in the wallet is the visible half; this is what holds
  // against a bare API call.
  if (context.user && !context.user.creationAllowed) {
    const refused = (rights as RIGHTS[]).filter((right) =>
      RESTRICTED_FOR_PROJECT_ACCOUNT.includes(right),
    )
    if (refused.length !== 0) {
      throw new Error('401 Unauthorized')
    }
  }

  // The long-lived sign-in has no successor: it runs on as long as the member uses it. A question
  // the wallet asked on its own is no use (renew-session: false), or an open tab would keep it.
  if (lite) {
    context.liteSession = lite
    if (context.renewSession !== false && liteSessionNeedsTouch(lite.lastUsedAt, now)) {
      await dbTouchLiteSession(lite.id, now)
    }
    return true
  }
  // set new header token
  if (successor) {
    context.setHeaders.push({
      key: 'token',
      value: successor,
    })
  }
  return true
}
