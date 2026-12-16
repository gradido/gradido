import { ensureUrlEndsWithSlash } from 'core'
import {
  AuthContext,
  AuthError,
  AuthSigningType,
  Duration,
  JwtPayloadSubject,
  JwtSigner,
  Result,
  renewUserToken,
  Uuid,
  verifyUserToken,
} from 'shared'
import { CONFIG } from '@/config/'

// built once at module load: an invalid COMMUNITY_URL or JWT_EXPIRES_IN stops the server at startup
// the audience is the community url with trailing slash, a client that builds this token itself
// (dlt-connector) has to write it the same way
const authContext = new AuthContext({
  issuer: CONFIG.COMMUNITY_URL,
  audience: ensureUrlEndsWithSlash(CONFIG.COMMUNITY_URL),
  durationSeconds: Number(Duration.fromString(CONFIG.JWT_EXPIRES_IN).seconds),
  signer: new JwtSigner(CONFIG.JWT_SECRET, AuthSigningType.HMAC),
})

/**
 * Creates the session token for a user, valid for `CONFIG.JWT_EXPIRES_IN`.
 * @throws if subject is neither a uuid v4 nor 'dlt-connector'
 */
export function encode(subject: Uuid | 'dlt-connector'): string {
  return authContext.createUserToken(subject.toString())
}

/**
 * Verifies the session token of a request and if renewToken, creates its successor in the same native call.
 * @returns user gradidoId (subject) and the fresh token if renewToken was true and token was valid, else why not
 */
export function verifyOrRenew(
  token: string,
  renewToken?: boolean,
): Result<{ subject: JwtPayloadSubject; token?: string }, AuthError> {
  if (renewToken === false) {
    const verified = verifyUserToken(token, authContext)
    if (!verified.success) {
      return verified
    }
    return { success: true, value: { subject: verified.value } }
  }
  return renewUserToken(token, authContext)
}
