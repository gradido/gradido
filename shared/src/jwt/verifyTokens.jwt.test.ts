// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { JWT_LEEWAY_SECONDS } from 'shared-native'
import { Uuid } from '../data/Uuid'
import { AuthSigningType } from '../enum'
import { AuthErrorType } from '../errorTypes'
import {
  base64UrlJson,
  decodeSegment,
  nowSeconds,
  signRawToken,
  signTestToken,
  TEST_AUDIENCE,
  TEST_GRADIDO_ID,
  testAuthContext,
  testSecretKey,
  testSigner,
  validTestPayload,
} from './testHelpers.jwt'
import { AuthenticationFailed, renewUserToken, verifyUserToken } from './verifyTokens.jwt'

const verified = (value: string) => ({
  success: true,
  value: value === 'dlt-connector' ? value : Uuid.parse(value),
})
// the reason stays named for the reader and goes to the log only; the caller learns whether the
// token expired (TimedOut) or failed for any other reason (Unauthorized)
const refused = (reason: AuthenticationFailed['type']) => ({
  success: false,
  error: expect.objectContaining({
    type: reason === 'EXPIRED_JWT_TOKEN' ? AuthErrorType.TimedOut : AuthErrorType.Unauthorized,
  }),
})

// the native AuthContext reads Date.now() itself: margins of a few seconds keep these tests from
// depending on the second they run in; second-exact limits are tested in shared-native
const MARGIN = 10

describe('verifyUserToken', () => {
  describe('valid token', () => {
    it('returns the gradido id of a token from AuthContext.createUserToken', () => {
      const token = testAuthContext().createUserToken(TEST_GRADIDO_ID)
      expect(verifyUserToken(token, testAuthContext())).toEqual(verified(TEST_GRADIDO_ID))
    })

    // the token dlt-connector/src/client/backend/BackendClient.ts builds
    it('returns "dlt-connector" for the token of the dlt-connector', () => {
      const token = testAuthContext().createUserToken('dlt-connector')
      expect(verifyUserToken(token, testAuthContext())).toEqual(verified('dlt-connector'))
    })

    it('accepts the optional claims iat and jti', () => {
      const token = signTestToken(
        validTestPayload({ iat: nowSeconds(), jti: 'b0a4a1f5-8f4e-4b0c-9a3e-2d5c6f7a8b9c' }),
      )
      expect(verifyUserToken(token, testAuthContext())).toEqual(verified(TEST_GRADIDO_ID))
    })
  })

  describe('signature', () => {
    it('rejects a token signed with another key', () => {
      const token = signTestToken(validTestPayload(), undefined, testSecretKey('another secret'))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('INVALID_SIGNATURE'))
    })

    it('rejects a token whose payload was exchanged after signing', () => {
      const [header, , signature] = signTestToken(validTestPayload()).split('.')
      const forgedPayload = base64UrlJson(
        validTestPayload({ sub: '9f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f' }),
      )
      expect(
        verifyUserToken(`${header}.${forgedPayload}.${signature}`, testAuthContext()),
      ).toMatchObject(refused('INVALID_SIGNATURE'))
    })

    it('rejects a token with an empty signature', () => {
      const [header, payload] = signTestToken(validTestPayload()).split('.')
      expect(verifyUserToken(`${header}.${payload}.`, testAuthContext())).toMatchObject(
        refused('INVALID_SIGNATURE'),
      )
    })

    it('rejects a token with a truncated signature', () => {
      const token = signTestToken(validTestPayload())
      expect(verifyUserToken(token.slice(0, -4), testAuthContext())).toMatchObject(
        refused('INVALID_SIGNATURE'),
      )
    })
  })

  describe('header', () => {
    it('rejects the algorithm "none"', () => {
      const token = `${base64UrlJson({ alg: 'none', typ: 'JWT' })}.${base64UrlJson(validTestPayload())}.`
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('UNEXPECTED_FORMAT'))
    })

    it('rejects another algorithm even with a matching HMAC', () => {
      const token = signTestToken(validTestPayload(), { alg: 'HS512', typ: 'JWT' })
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('UNEXPECTED_FORMAT'))
    })

    // the header is compared as a string, not parsed: only the exact bytes this module writes pass
    it('rejects a HS256 header that is not byte for byte its own', () => {
      const withoutTyp = signTestToken(validTestPayload(), { alg: 'HS256' })
      const otherKeyOrder = signTestToken(validTestPayload(), { typ: 'JWT', alg: 'HS256' })
      expect(verifyUserToken(withoutTyp, testAuthContext())).toMatchObject(
        refused('UNEXPECTED_FORMAT'),
      )
      expect(verifyUserToken(otherKeyOrder, testAuthContext())).toMatchObject(
        refused('UNEXPECTED_FORMAT'),
      )
    })
  })

  describe('signing type', () => {
    const hs512 = () => testAuthContext({ signer: testSigner(undefined, AuthSigningType.HMAC512) })

    it('returns the gradido id of a HS512 token under a HS512 auth context', () => {
      const token = hs512().createUserToken(TEST_GRADIDO_ID)
      expect(verifyUserToken(token, hs512())).toEqual(verified(TEST_GRADIDO_ID))
    })

    it('rejects a HS256 token under a HS512 auth context and the other way round', () => {
      expect(
        verifyUserToken(testAuthContext().createUserToken(TEST_GRADIDO_ID), hs512()),
      ).toMatchObject(refused('UNEXPECTED_FORMAT'))
      expect(
        verifyUserToken(hs512().createUserToken(TEST_GRADIDO_ID), testAuthContext()),
      ).toMatchObject(refused('UNEXPECTED_FORMAT'))
    })

    it('rejects a HS512 header over a HS256 signature', () => {
      const token = signTestToken(validTestPayload(), { alg: 'HS512', typ: 'JWT' })
      expect(verifyUserToken(token, hs512())).toMatchObject(refused('INVALID_SIGNATURE'))
    })
  })

  describe('malformed input', () => {
    it('rejects a valid token with a fourth segment appended', () => {
      const token = signTestToken(validTestPayload())
      expect(verifyUserToken(`${token}.junk`, testAuthContext())).toMatchObject(
        refused('INVALID_JWT_TOKEN'),
      )
      expect(verifyUserToken(`${token}.`, testAuthContext())).toMatchObject(
        refused('INVALID_JWT_TOKEN'),
      )
    })

    it.each(['', 'abc', 'a.b', '..', 'not a token at all'])('rejects %p', (token) => {
      expect(verifyUserToken(token, testAuthContext()).success).toBe(false)
    })

    it('rejects a correctly signed payload that is no json', () => {
      const token = signRawToken(
        base64UrlJson({ alg: 'HS256', typ: 'JWT' }),
        Buffer.from('no json').toString('base64url'),
      )
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('INVALID_JWT_TOKEN'))
    })
  })

  describe('payload', () => {
    it.each(['iss', 'sub', 'aud', 'exp'])('rejects a token without %s', (claim) => {
      const payload = validTestPayload()
      delete payload[claim]
      expect(verifyUserToken(signTestToken(payload), testAuthContext())).toMatchObject(
        refused('INVALID_JWT_TOKEN'),
      )
    })

    it('rejects a subject that is neither a uuid v4 nor the dlt-connector', () => {
      const token = signTestToken(validTestPayload({ sub: 'some-service' }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('INVALID_JWT_TOKEN'))
    })

    it('rejects an expiration time that is no integer', () => {
      const token = signTestToken(validTestPayload({ exp: '2026-01-01' }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('INVALID_JWT_TOKEN'))
    })
  })

  describe('issued at', () => {
    it('accepts a token issued less than the leeway in the future', () => {
      const token = signTestToken(
        validTestPayload({ iat: nowSeconds() + JWT_LEEWAY_SECONDS - MARGIN }),
      )
      expect(verifyUserToken(token, testAuthContext())).toEqual(verified(TEST_GRADIDO_ID))
    })

    it('rejects a token issued more than the leeway in the future', () => {
      const token = signTestToken(
        validTestPayload({ iat: nowSeconds() + JWT_LEEWAY_SECONDS + MARGIN }),
      )
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('INVALID_JWT_TOKEN'))
    })
  })

  describe('expiration', () => {
    it('accepts a token less than the leeway after its expiration time', () => {
      const token = signTestToken(
        validTestPayload({ exp: nowSeconds() - JWT_LEEWAY_SECONDS + MARGIN }),
      )
      expect(verifyUserToken(token, testAuthContext())).toEqual(verified(TEST_GRADIDO_ID))
    })

    it('rejects a token more than the leeway after its expiration time', () => {
      const token = signTestToken(
        validTestPayload({ exp: nowSeconds() - JWT_LEEWAY_SECONDS - MARGIN }),
      )
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('EXPIRED_JWT_TOKEN'))
    })

    it('rejects a token once its duration and the leeway have passed', () => {
      const issuedAt = nowSeconds() - 600 - JWT_LEEWAY_SECONDS - MARGIN
      const token = signTestToken(validTestPayload({ iat: issuedAt, exp: issuedAt + 600 }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(refused('EXPIRED_JWT_TOKEN'))
    })
  })

  describe('issuer and audience', () => {
    it('rejects a token issued by another community', () => {
      const token = signTestToken(validTestPayload({ iss: 'https://other.example' }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(
        refused('FOREIGN_ISSUER_OR_AUDIENCE'),
      )
    })

    it('rejects a token meant for another community', () => {
      const token = signTestToken(validTestPayload({ aud: 'https://other.example' }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(
        refused('FOREIGN_ISSUER_OR_AUDIENCE'),
      )
    })

    it('rejects a token whose audience differs only by the trailing slash', () => {
      const token = signTestToken(validTestPayload({ aud: TEST_AUDIENCE.slice(0, -1) }))
      expect(verifyUserToken(token, testAuthContext())).toMatchObject(
        refused('FOREIGN_ISSUER_OR_AUDIENCE'),
      )
    })

    // what keeps the tokens of two purposes apart that share secret, issuer and subject
    it('rejects its own token under another audience in the auth context', () => {
      const token = testAuthContext().createUserToken(TEST_GRADIDO_ID)
      expect(
        verifyUserToken(token, testAuthContext({ audience: `${TEST_AUDIENCE}hook/gms/` })),
      ).toMatchObject(refused('FOREIGN_ISSUER_OR_AUDIENCE'))
    })

    it('rejects its own token under another issuer in the auth context', () => {
      const token = testAuthContext().createUserToken(TEST_GRADIDO_ID)
      expect(
        verifyUserToken(token, testAuthContext({ issuer: 'https://other.example' })),
      ).toMatchObject(refused('FOREIGN_ISSUER_OR_AUDIENCE'))
    })
  })
})

describe('renewUserToken', () => {
  it('returns the subject and a token issued now that verifyUserToken accepts', () => {
    const authContext = testAuthContext()
    const before = nowSeconds()
    const token = signTestToken(validTestPayload({ iat: before - 60, exp: before + 540 }))
    const renewed = renewUserToken(token, authContext)
    if (!renewed.success) {
      throw new Error(`expected success, got ${renewed.error.type}`)
    }
    expect(renewed.value.subject).toEqual(Uuid.parse(TEST_GRADIDO_ID))
    const { iat, exp, sub } = decodeSegment(renewed.value.token.split('.')[1]) as {
      iat: number
      exp: number
      sub: string
    }
    expect(sub).toBe(TEST_GRADIDO_ID)
    expect(iat).toBeGreaterThanOrEqual(before)
    expect(exp - iat).toBe(600)
    expect(verifyUserToken(renewed.value.token, authContext)).toEqual(verified(TEST_GRADIDO_ID))
  })

  it('refuses an expired token', () => {
    const issuedAt = nowSeconds() - 600 - JWT_LEEWAY_SECONDS - MARGIN
    const token = signTestToken(validTestPayload({ iat: issuedAt, exp: issuedAt + 600 }))
    expect(renewUserToken(token, testAuthContext())).toMatchObject(refused('EXPIRED_JWT_TOKEN'))
  })

  it('refuses a token of another audience', () => {
    const token = signTestToken(validTestPayload({ aud: 'https://other.example' }))
    expect(renewUserToken(token, testAuthContext())).toMatchObject(
      refused('FOREIGN_ISSUER_OR_AUDIENCE'),
    )
  })
})
