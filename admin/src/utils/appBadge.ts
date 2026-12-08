// AI-GENERATED — not an architecture reference

/**
 * The number on the icon of the installed app -- in the Dock, on the taskbar, on the home screen
 * (Badging API, `navigator.setAppBadge`). Installed, the wallet opens the admin in its own window
 * (its manifest's scope is the whole origin), and the icon is the wallet's: the admin writes on it
 * what the wallet would, so that the icon follows what arrives also while the admin stands in that
 * window (Bernd, 08.12.2026; walletNews.store).
 *
 * As in the wallet (frontend/src/utils/appBadge.js), only a page in the app's own window writes the
 * number, never a tab: a tab of the same browser can be signed in as somebody else. Where the
 * browser has no such API nothing happens; Safari refuses it until notifications are allowed, and
 * the refusal is let go.
 */

/** How often the bar asks while the admin in the app's window is out of sight, as the wallet does. */
export const APP_BADGE_HIDDEN_INTERVAL_MS = 60000

/** Whether this page writes the number on the app's icon. */
export const appBadgeShown = () =>
  typeof navigator.setAppBadge === 'function' &&
  typeof navigator.clearAppBadge === 'function' &&
  (window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true)

// the number written last: the bar writes with every redraw, the icon only when it changes
let shown: number | null = null

/** Puts `count` on the app's icon, or takes the number away at 0. Nothing in a tab. */
export const showAppBadge = (count: number) => {
  if (count === shown || !appBadgeShown()) {
    return
  }
  shown = count
  ;(count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {
    // refused: the icon stays as it is, and the next write tries again
    shown = null
  })
}
