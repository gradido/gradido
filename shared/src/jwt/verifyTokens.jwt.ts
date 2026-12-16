import { getLogger } from 'log4js'
import type { AuthContext, JwtVerifyError } from 'shared-native'
import { LOG4JS_BASE_CATEGORY_NAME } from '../const'
import { Uuid } from '../data/Uuid'
import { AuthError, AuthErrorType, DomainError, Result } from '../errorTypes'
import { JwtPayloadSubject } from './jwt.schema'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.jwt.verifyTokens`)

/**
 * Expected failure of an authentication, returned in a `Result` rather than thrown.
 * `message` is for the log, `type` for the code.
 */
export class AuthenticationFailed extends DomainError {
  public constructor(
    message: string,
    public readonly type: JwtVerifyError['name'],
  ) {
    super(message)
  }
}

/**
 * Verifies a token created by `AuthContext.createUserToken` with the same auth context.
 *
 * Valid is a token that
 * - consists of exactly three segments
 * - carries exactly the header `authContext.signer` writes
 * - is signed by `authContext.signer`
 * - has a payload matching `jwtPayloadSchema` (`iss` and `aud` are compared, not parsed as url)
 * - is not issued in the future and not expired, each with `JWT_LEEWAY_SECONDS` of tolerance
 * - names `authContext.issuer` as `iss` and `authContext.audience` as `aud`
 *
 * All of it is checked natively, by `AuthContext.verifyUserToken` (shared-native).
 *
 * Tokens for different purposes are told apart by their audience (and their signing type):
 * a token is only valid under the auth context of the purpose it was created for.
 *
 * Never throws. The reason for a rejection is returned and goes to the log as warning,
 * an expired token, the ordinary end of a session, only as debug.
 *
 * The dlt-connector authenticates with a token of the same shape and `sub: 'dlt-connector'`.
 *
 * @param jwtToken the token as received, without "Bearer " prefix
 * @param authContext issuer, audience and signer to verify against, `duration` is not used here
 * @returns gradido id of user (or 'dlt-connector') if valid, else why not
 */
export function verifyUserToken(
  jwtToken: string,
  authContext: AuthContext,
): Result<JwtPayloadSubject, AuthError> {
  const result = authContext.verifyUserToken(jwtToken)
  if (result.success) {
    return { success: true, value: subjectOf(result.value) }
  } else {
    return refused(result.error)
  }
}

/**
 * `verifyUserToken`, and for a valid token at once its successor: the same user, issued now,
 * valid for `authContext.duration` - what `AuthContext.createUserToken` would create, from the same native
 * call that verified the token.
 *
 * @returns gradido id of user (or 'dlt-connector') and the fresh token if valid, else why not
 */
export function renewUserToken(
  jwtToken: string,
  authContext: AuthContext,
): Result<{ subject: JwtPayloadSubject; token: string }, AuthError> {
  const result = authContext.renewUserToken(jwtToken)
  if (!result.success) {
    return refused(result.error)
  }
  const { subject, token } = result.value
  return {
    success: true,
    value: { subject: subjectOf(subject), token },
  }
}

// the native side checked the subject: a lowercase uuid v4 or 'dlt-connector', so parse does not throw
function subjectOf(subject: string): JwtPayloadSubject {
  return subject === 'dlt-connector' ? subject : Uuid.parse(subject)
}

// the one place a rejection is logged; an expired token, the ordinary end of a session, only
// as debug
function refused(reason: JwtVerifyError): {
  success: false
  error: AuthError
} {
  const error = new AuthenticationFailed(reason.message, reason.name)
  if (error.type === 'EXPIRED_JWT_TOKEN') {
    logger.debug(`expired login token: ${error.message}`)
    return { success: false, error: new AuthError(AuthErrorType.TimedOut) }
  } else {
    logger.warn(`error verify login token: ${error.type}: ${error.message}`)
  }
  return { success: false, error: new AuthError(AuthErrorType.Unauthorized) }
}
