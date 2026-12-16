// AI-GENERATED — not an architecture reference
import { AUTH_TOKEN_KEY } from '../src/utils/authToken'
import { LITE_TOKEN_KEY } from '../src/utils/liteToken'

/** A token of the hour that names `member` (its `sub`, utils/authToken.js tokenSubject). */
export const hourTokenOf = (member) =>
  `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ sub: member })).replace(/=+$/, '')}.signature`

/**
 * What a device holds that keeps `member` signed in ("Angemeldet bleiben", utils/liteToken.js):
 * the long-lived `token`, and the token of the hour kept for both apps, which names the member and
 * may have run out.
 */
export const keepSignedIn = (member, token, win = window) => {
  win.localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify({ token: hourTokenOf(member), at: 1 }))
  win.localStorage.setItem(LITE_TOKEN_KEY, JSON.stringify({ token, member: member.toLowerCase() }))
}
