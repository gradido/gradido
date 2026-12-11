// AI-GENERATED — not an architecture reference
import { createHash, randomBytes } from 'node:crypto'
import { Duration } from 'shared'
import { LITE_RIGHTS } from './LITE_RIGHTS'
import { Role } from './Role'

/**
 * "Angemeldet bleiben" (Bernd 04.12.2026): beside the session of an hour, a device may keep a
 * sign-in of its own that reaches the harmless part of the wallet (LITE_RIGHTS) and lasts until
 * the member has not used it for LITE_SESSION_DAYS. Its token is no JWT: a random string the
 * server keeps as its hash (`lite_sessions`), so that signing out on the device and a new
 * password end it at once.
 */
export const LITE_SESSION_DAYS = 30
// A use is written down at most once an hour, not with every request of the device.
const TOUCH_INTERVAL_MS = Duration.hours(1).toMsNumber()
// A JWT begins with `eyJ`; this prefix tells the two apart before anything is decoded.
const LITE_TOKEN_PREFIX = 'lite_'

/**
 * What isAuthorized answers where the member holds a right that this sign-in leaves to the
 * password. ⛔ The wallets read it to open the password window: pinned on their side as well.
 */
export const PASSWORD_CONFIRMATION_REQUIRED = '403.14 - Password confirmation required'

export const newLiteToken = (): string => LITE_TOKEN_PREFIX + randomBytes(32).toString('base64url')

export const isLiteToken = (token: string): boolean => token.startsWith(LITE_TOKEN_PREFIX)

export const liteTokenHash = (token: string): Buffer => createHash('sha256').update(token).digest()

/** The earliest last use of a sign-in that still runs at `now`. */
export const liteSessionUsedSince = (now: Date): Date =>
  new Date(now.getTime() - Duration.days(LITE_SESSION_DAYS).toMsNumber())

/** Whether a use at `now` is to be written down: the last one written is an hour old or more. */
export const liteSessionNeedsTouch = (lastUsedAt: Date, now: Date): boolean =>
  now.getTime() - lastUsedAt.getTime() >= TOUCH_INTERVAL_MS

/** The member's role, narrowed to what this sign-in reaches. */
export const liteRole = (role: Role): Role =>
  new Role(
    role.id,
    [...role.rightsSet].filter((right) => LITE_RIGHTS.has(right)),
  )
