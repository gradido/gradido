// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { createHmac } from 'node:crypto'
import { jwtVerify } from 'jose'
import { Duration } from '../data'
import { AuthSigningType } from '../enum'
import {
  decodeSegment,
  TEST_AUDIENCE,
  TEST_GRADIDO_ID,
  TEST_ISSUER,
  testAuthContext,
  testSecretKey,
  testSigner,
} from './testHelpers.jwt'

// the token as the native AuthContext creates it, checked from outside: node:crypto and jose
describe('AuthContext.createUserToken', () => {
  it('builds a compact jwt of three base64url segments', () => {
    const segments = testAuthContext().createUserToken(TEST_GRADIDO_ID).split('.')
    expect(segments).toHaveLength(3)
    for (const segment of segments) {
      expect(segment).toMatch(/^[A-Za-z0-9_-]+$/)
    }
  })

  it('writes the header of the signer in the auth context', () => {
    const [hs256] = testAuthContext().createUserToken(TEST_GRADIDO_ID).split('.')
    const [hs512] = testAuthContext({ signer: testSigner(undefined, AuthSigningType.HMAC512) })
      .createUserToken(TEST_GRADIDO_ID)
      .split('.')
    expect(decodeSegment(hs256)).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(decodeSegment(hs512)).toEqual({ alg: 'HS512', typ: 'JWT' })
  })

  it('names issuer and audience of the auth context and the user as subject', () => {
    const [, payload] = testAuthContext().createUserToken(TEST_GRADIDO_ID).split('.')
    expect(decodeSegment(payload)).toMatchObject({
      iss: TEST_ISSUER,
      aud: TEST_AUDIENCE,
      sub: TEST_GRADIDO_ID,
    })
  })

  it('is issued now, by the system clock', () => {
    const before = Math.floor(Date.now() / 1000)
    const [, payload] = testAuthContext().createUserToken(TEST_GRADIDO_ID).split('.')
    const after = Math.floor(Date.now() / 1000)
    const { iat } = decodeSegment(payload) as { iat: number }
    expect(iat).toBeGreaterThanOrEqual(before)
    expect(iat).toBeLessThanOrEqual(after)
  })

  // the frontend counts the session from its own clock with `exp - iat` (frontend store.js)
  it('carries the duration of the auth context as exp - iat', () => {
    const [, payload] = testAuthContext({ durationSeconds: Number(Duration.hours(2).seconds) })
      .createUserToken(TEST_GRADIDO_ID)
      .split('.')
    const { exp, iat } = decodeSegment(payload) as { exp: number; iat: number }
    expect(exp - iat).toBe(2 * 60 * 60)
  })

  it('signs header and payload with the HMAC of the signer', () => {
    const [header, payload, signature] = testAuthContext()
      .createUserToken(TEST_GRADIDO_ID)
      .split('.')
    const expected = createHmac('sha256', testSecretKey())
      .update(`${header}.${payload}`)
      .digest('base64url')
    expect(signature).toBe(expected)
  })

  it('is accepted by a standard jwt library', async () => {
    for (const [type, alg] of [
      [AuthSigningType.HMAC, 'HS256'],
      [AuthSigningType.HMAC512, 'HS512'],
    ] as const) {
      const token = testAuthContext({ signer: testSigner(undefined, type) }).createUserToken(
        TEST_GRADIDO_ID,
      )
      const { payload, protectedHeader } = await jwtVerify(
        token,
        new TextEncoder().encode('secret123'),
        { issuer: TEST_ISSUER, audience: TEST_AUDIENCE, algorithms: [alg] },
      )
      expect(protectedHeader.alg).toBe(alg)
      expect(payload.sub).toBe(TEST_GRADIDO_ID)
    }
  })

  it('throws for a subject that is neither a uuid v4 nor the dlt-connector', () => {
    expect(() => testAuthContext().createUserToken('some-service')).toThrow(TypeError)
  })
})
