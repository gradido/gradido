
/**
 * "Angemeldet bleiben" (Bernd 04.12.2026): beside the session of an hour, a device may keep a
 * sign-in of its own that reaches the harmless part of the wallet (LITE_RIGHTS) and lasts until
 * the member has not used it for LITE_SESSION_DAYS. Its token is no JWT: a random string the
 * server keeps as its hash (`lite_sessions`), so that signing out on the device and a new
 * password end it at once.
 */

// A JWT begins with `eyJ`; this prefix tells the two apart before anything is decoded.
export const LITE_TOKEN_PREFIX = 'lite_'

export const isLiteToken = (token: string): boolean => token.startsWith(LITE_TOKEN_PREFIX)
