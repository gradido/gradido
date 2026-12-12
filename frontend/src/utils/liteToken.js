// AI-GENERATED — not an architecture reference
import { readAuthToken, tokenSubject } from './authToken'

/**
 * The token of the device's long-lived sign-in ("Angemeldet bleiben", Bernd 04.12.2026): kept
 * beside the session of the hour, and taken when that one has run out. It reaches the harmless
 * part of the wallet only (backend LITE_RIGHTS); for the rest the server asks for the password
 * (usePasswordConfirmation).
 *
 * In a key of its own, `{ token, member }`, not in the wallet's blob and not in `auth-token`:
 * - not in `auth-token`, which the admin interface takes its session from (utils/authToken.js):
 *   it reads this token only once its own session is over, for the numbers of its bar (also on
 *   the app's icon) and to lead the moderator's next click back here
 *   (admin/src/utils/liteToken.ts), signs nobody in with it, and ends it when the moderator
 *   signs out there;
 * - not in the blob, which every window writes as a whole with each change: a window opened
 *   before the sign-in would write it away again. Read where it is needed, so that every window
 *   goes by what the device holds now.
 * - with the member it belongs to: another member signed in on this device does not take it.
 *
 * ⛔ And it counts only while the token kept for both apps (`auth-token`) names that member too,
 * run out or not -- as in the Mithril wallet (Session `#liteFor`). That token says who is signed
 * in on this device: the admin interface signs out by removing it, and signs another member in by
 * writing theirs, without touching this key. Without the check, the wallet's stored member and
 * this token would go on as the member signed out there, or in place of the member signed in
 * there -- also on the handover `/authenticate` with a token of that member that has run out.
 */
export const LITE_TOKEN_KEY = 'gradido-lite-token'

/** The token kept for `member` (a gradidoID) while `auth-token` names them too, or null. */
export const readLiteToken = (member, win = window) => {
  try {
    const kept = JSON.parse(win.localStorage.getItem(LITE_TOKEN_KEY))
    return typeof member === 'string' &&
      kept?.member === member.toLowerCase() &&
      typeof kept.token === 'string' &&
      tokenSubject(readAuthToken(win)?.token) === kept.member
      ? kept.token
      : null
  } catch {
    // Private mode, or something that is no JSON.
    return null
  }
}

/** Keeps `token` for `member`, or removes the token kept where `token` is none. */
export const keepLiteToken = (token, member, win = window) => {
  try {
    if (token && typeof member === 'string') {
      win.localStorage.setItem(
        LITE_TOKEN_KEY,
        JSON.stringify({ token, member: member.toLowerCase() }),
      )
    } else {
      win.localStorage.removeItem(LITE_TOKEN_KEY)
    }
  } catch {
    // Private mode or a full storage: the device keeps nobody signed in.
  }
}
