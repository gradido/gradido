// AI-GENERATED — not an architecture reference
import { createHmac } from 'node:crypto'
import { SignJWT } from 'jose'
import { AuthErrorType, JwtPayloadSubject, Uuid } from 'shared'
import { CONFIG } from '@/config'
import { encode, verifyOrRenew } from './JWT'

const gradidoID = Uuid.parse('3d813cbb-47fb-42ba-91df-831e1593ac29')

const payloadOf = (token: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())

describe('auth/JWT', () => {
  describe('encode', () => {
    it('creates a token for this community', () => {
      expect(payloadOf(encode(gradidoID))).toMatchObject({
        iss: CONFIG.COMMUNITY_URL,
        aud: `${CONFIG.COMMUNITY_URL}/`,
        sub: gradidoID.toString(),
      })
    })

    it('signs with CONFIG.JWT_SECRET', () => {
      const [header, payload, signature] = encode(gradidoID).split('.')
      const expected = createHmac('sha256', Buffer.from(CONFIG.JWT_SECRET, 'utf8'))
        .update(`${header}.${payload}`)
        .digest('base64url')
      expect(signature).toBe(expected)
    })

    it('expires in the future', () => {
      const { exp } = payloadOf(encode(gradidoID))
      expect(exp).toBeGreaterThan(Math.floor(Date.now() / 1000))
    })

    it('throws for a uuid that is no v4', () => {
      expect(() => encode(Uuid.NIL)).toThrow()
    })
  })

  describe('verifyOrRenew', () => {
    // only verifies, like the routes that renew no token
    const subjectOf = (token: string): JwtPayloadSubject | null => {
      const verified = verifyOrRenew(token, false)
      return verified.success ? verified.value.subject : null
    }
    const errorTypeOf = (token: string, renewToken?: boolean): AuthErrorType | undefined => {
      const verified = verifyOrRenew(token, renewToken)
      return verified.success ? undefined : verified.error.type
    }

    it('returns the gradido id of an encoded token', () => {
      expect(subjectOf(encode(gradidoID))).toEqual(gradidoID)
    })

    it('issues no successor with renewToken false', () => {
      const verified = verifyOrRenew(encode(gradidoID), false)
      expect(verified.success && verified.value.token).toBeUndefined()
    })

    it('issues a successor for the same gradido id otherwise', () => {
      const renewed = verifyOrRenew(encode(gradidoID), true)
      expect(renewed.success).toBe(true)
      expect(renewed.success && renewed.value.subject).toEqual(gradidoID)
      expect(renewed.success && subjectOf(renewed.value.token ?? '')).toEqual(gradidoID)
    })

    it('refuses as Unauthorized a token signed with another secret', () => {
      const [header, payload] = encode(gradidoID).split('.')
      const signature = createHmac('sha256', 'another secret')
        .update(`${header}.${payload}`)
        .digest('base64url')
      const token = `${header}.${payload}.${signature}`
      expect(subjectOf(token)).toBeNull()
      expect(errorTypeOf(token, false)).toBe(AuthErrorType.Unauthorized)
      expect(errorTypeOf(token, true)).toBe(AuthErrorType.Unauthorized)
    })

    it('refuses as TimedOut an expired token, with and without renewing', async () => {
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
        .setSubject(gradidoID.toString())
        .setIssuer(CONFIG.COMMUNITY_URL)
        .setAudience(CONFIG.COMMUNITY_URL.replace(/\/*$/, '/'))
        .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
        .sign(new TextEncoder().encode(CONFIG.JWT_SECRET))
      expect(errorTypeOf(token, false)).toBe(AuthErrorType.TimedOut)
      expect(errorTypeOf(token, true)).toBe(AuthErrorType.TimedOut)
    })

    it('returns the dlt-connector as it is', () => {
      expect(subjectOf(encode('dlt-connector'))).toBe('dlt-connector')
    })

    // the token dlt-connector/src/client/backend/BackendClient.ts builds with jose
    it('returns "dlt-connector" for the token of the dlt-connector', async () => {
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuedAt()
        .setSubject('dlt-connector')
        .setIssuer(CONFIG.COMMUNITY_URL)
        .setAudience(CONFIG.COMMUNITY_URL.replace(/\/*$/, '/'))
        .setExpirationTime('10m')
        .sign(new TextEncoder().encode(CONFIG.JWT_SECRET))
      expect(subjectOf(token)).toBe('dlt-connector')
    })

    it('refuses as Unauthorized an empty token', () => {
      expect(errorTypeOf('', false)).toBe(AuthErrorType.Unauthorized)
    })

    it('refuses as Unauthorized something that is no token', () => {
      expect(errorTypeOf('no.jwt.token', false)).toBe(AuthErrorType.Unauthorized)
    })
  })
})
