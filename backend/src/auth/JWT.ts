import { ensureUrlEndsWithSlash } from 'core'
import {
  AuthContext,
  AuthSigningType,
  Duration,
  JwtPayloadSubject,
  JwtSigner,
  renewUserToken,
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
 * Verifies the session token of a request.
 * @returns user gradidoId if valid or null
 */
export function decode(token: string): JwtPayloadSubject | null {
  const verified = verifyUserToken(token, authContext)
  return verified.success ? verified.value : null
}

/**
 * Creates the session token for a user, valid for `CONFIG.JWT_EXPIRES_IN`.
 * @throws if gradidoID is neither a uuid v4 nor 'dlt-connector'
 */
export function encode(gradidoID: string): string {
  return authContext.createUserToken(gradidoID)
}

/**
 * Verifies the session token of a request and creates its successor in the same native call.
 * @returns user gradidoId (subject) and the fresh token if valid, else why not
 */
export function renew(token: string): ReturnType<typeof renewUserToken> {
  return renewUserToken(token, authContext)
}
