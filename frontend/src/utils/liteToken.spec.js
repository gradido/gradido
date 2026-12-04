// AI-GENERATED — not an architecture reference
import { afterEach, describe, expect, it } from 'vitest'
import { keepLiteToken, LITE_TOKEN_KEY, readLiteToken } from './liteToken'

const ANNA = '0b2f6e11-2c3d-4e5f-8a9b-0c1d2e3f4a5b'
const BEN = '7a6b5c4d-3e2f-4a1b-8c0d-9e8f7a6b5c4d'

describe('the long-lived token of the device', () => {
  afterEach(() => window.localStorage.clear())

  // ⛔ The key and its form are shared with the Mithril wallet (frontend-mithril Session.ts)
  it('is kept under its own key, with the member it is of, lowercased', () => {
    keepLiteToken('lite_anna', ANNA.toUpperCase())
    expect(JSON.parse(window.localStorage.getItem(LITE_TOKEN_KEY))).toEqual({
      token: 'lite_anna',
      member: ANNA,
    })
    expect(LITE_TOKEN_KEY).toBe('gradido-lite-token')
  })

  it('is read for its member only', () => {
    keepLiteToken('lite_anna', ANNA)
    expect(readLiteToken(ANNA)).toBe('lite_anna')
    expect(readLiteToken(ANNA.toUpperCase())).toBe('lite_anna')
    expect(readLiteToken(BEN)).toBeNull()
    expect(readLiteToken(null)).toBeNull()
  })

  it('is let go where no token is given', () => {
    keepLiteToken('lite_anna', ANNA)
    keepLiteToken(null, ANNA)
    expect(window.localStorage.getItem(LITE_TOKEN_KEY)).toBeNull()
  })

  it('is none where the key holds no JSON', () => {
    window.localStorage.setItem(LITE_TOKEN_KEY, 'lite_anna')
    expect(readLiteToken(ANNA)).toBeNull()
  })
})
