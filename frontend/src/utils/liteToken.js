// AI-GENERATED — not an architecture reference

/**
 * The token of the device's long-lived sign-in ("Angemeldet bleiben", Bernd 04.12.2026): kept
 * beside the session of the hour, and taken when that one has run out. It reaches the harmless
 * part of the wallet only (backend LITE_RIGHTS); for the rest the server asks for the password
 * (usePasswordConfirmation).
 *
 * In a key of its own, `{ token, member }`, not in the wallet's blob and not in `auth-token`:
 * - not in `auth-token`, which the admin interface reads (utils/authToken.js): it never sees
 *   this token;
 * - not in the blob, which every window writes as a whole with each change: a window opened
 *   before the sign-in would write it away again. Read where it is needed, so that every window
 *   goes by what the device holds now.
 * - with the member it belongs to: another member signed in on this device does not take it.
 */
export const LITE_TOKEN_KEY = 'gradido-lite-token'

/** The token kept for `member` (a gradidoID), or null. */
export const readLiteToken = (member, win = window) => {
  try {
    const kept = JSON.parse(win.localStorage.getItem(LITE_TOKEN_KEY))
    return typeof member === 'string' &&
      kept?.member === member.toLowerCase() &&
      typeof kept.token === 'string'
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
