// AI-GENERATED — not an architecture reference

import { describe, expect, it } from 'bun:test'
import { AUTH_TOKEN_KEY } from './authToken'
import { LITE_TOKEN_KEY, readLiteToken } from './liteToken'

/**
 * The wallet's long-lived sign-in, read by the admin once its own session is over: only for the
 * member it belongs to, and only while the token kept for both apps names that member too.
 */
describe('liteToken', () => {
  const BIBI = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d'
  const BOB = '7a6b5c4d-3e2f-4a1b-8c0d-9e8f7a6b5c4d'

  /** A token naming `sub`, written as the server writes one: base64url, without padding. */
  const tokenOf = (sub: string) =>
    `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ sub }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')}.signature`

  /** A window whose storage holds `items`, as the wallet wrote them; or refuses every read. */
  const windowWith = (items: Record<string, string>, { refuses = false } = {}) =>
    ({
      localStorage: {
        getItem: (key: string) => {
          if (refuses) {
            throw new Error('SecurityError')
          }
          return items[key] ?? null
        },
      },
    }) as unknown as Window

  /** What the wallet keeps: the session of the hour of `signedIn`, the long sign-in of `kept`. */
  const device = (signedIn: string | null, kept: unknown) =>
    windowWith({
      ...(signedIn
        ? { [AUTH_TOKEN_KEY]: JSON.stringify({ token: tokenOf(signedIn), at: 1760000000000 }) }
        : {}),
      ...(kept === undefined ? {} : { [LITE_TOKEN_KEY]: JSON.stringify(kept) }),
    })

  // ⛔ The wallet keeps it under this word (frontend/src/utils/liteToken.js). The two apps share
  // no code: a key changed on one side alone would leave the admin without it after the hour.
  it('reads the key the wallet keeps it under', () => {
    expect(LITE_TOKEN_KEY).toBe('gradido-lite-token')
  })

  it('reads the token kept for the member while the token of both apps names them', () => {
    expect(readLiteToken(BIBI, device(BIBI, { token: 'lite', member: BIBI }))).toBe('lite')
  })

  // the gradidoID as the server writes it, the member as the wallet keeps it: lowercased
  it('takes the member however the server writes the gradidoID', () => {
    expect(readLiteToken(BIBI.toUpperCase(), device(BIBI, { token: 'lite', member: BIBI }))).toBe(
      'lite',
    )
  })

  it('reads nothing of a long sign-in that belongs to somebody else', () => {
    expect(readLiteToken(BIBI, device(BIBI, { token: 'lite', member: BOB }))).toBeNull()
  })

  // signed out there (the token removed), or somebody else signed in there
  it('reads nothing where the token of both apps names nobody, or somebody else', () => {
    expect(readLiteToken(BIBI, device(null, { token: 'lite', member: BIBI }))).toBeNull()
    expect(readLiteToken(BIBI, device(BOB, { token: 'lite', member: BIBI }))).toBeNull()
  })

  it('reads nothing for nobody signed in here', () => {
    expect(readLiteToken(undefined, device(BIBI, { token: 'lite', member: BIBI }))).toBeNull()
    expect(readLiteToken(null, device(BIBI, { token: 'lite', member: BIBI }))).toBeNull()
  })

  it.each([
    ['nothing kept', undefined],
    ['no token', { member: BIBI }],
    ['an empty token', { token: '', member: BIBI }],
    ['no member', { token: 'lite' }],
  ])('reads nothing where %s', (_case, kept) => {
    expect(readLiteToken(BIBI, device(BIBI, kept))).toBeNull()
  })

  it('reads nothing of what is no JSON, nor from a storage that refuses', () => {
    expect(readLiteToken(BIBI, windowWith({ [LITE_TOKEN_KEY]: '{lite' }))).toBeNull()
    expect(readLiteToken(BIBI, windowWith({}, { refuses: true }))).toBeNull()
  })
})
