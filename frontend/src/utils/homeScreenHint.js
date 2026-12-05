// AI-GENERATED — not an architecture reference

/**
 * The hint on the sign-in page of an iPhone or iPad: how the wallet goes onto the home screen
 * (Bernd, 05.12.2026). Safari has no button of its own for it, unlike Chrome on Android and on the
 * desk; the way lies hidden in its share menu. Only there, on the home screen, does the wallet get
 * notifications and the number on its icon, and only there is "Angemeldet bleiben" safe from
 * Safari's clearing of a site's storage after some days without a visit.
 *
 * Shown where Safari or another browser of iOS shows the page in a tab, never in the app of the
 * home screen itself. Closed once, it stays closed on this device: the home screen is a matter of
 * the device, not of a member, and nobody is signed in on the page it stands on. The overview
 * shows the same hint and keeps the same entry; the settings show the way whether closed or not
 * (components/Auth/HomeScreenHint.tsx).
 */

/** The device's entry that the hint was closed, read by both wallets: `closed`, or nothing. */
export const HOME_SCREEN_HINT_CLOSED_KEY = 'gradido-home-screen-hint-closed'

/**
 * Whether this tab offers the way onto the home screen, closed or not: on an iPhone or iPad (iPadOS
 * asks for the pages of the desk and names itself a Mac, told apart from one by its touch screen),
 * and not in the app of the home screen itself.
 */
export const homeScreenHintWanted = () =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) &&
  navigator.standalone !== true &&
  window.matchMedia?.('(display-mode: standalone)').matches !== true

/** The hint was closed on this device. */
export const homeScreenHintClosed = () => {
  try {
    return localStorage.getItem(HOME_SCREEN_HINT_CLOSED_KEY) === 'closed'
  } catch {
    // no storage (blocked): as if it had never been closed
    return false
  }
}

/** Keeps the hint closed on this device. */
export const closeHomeScreenHint = () => {
  try {
    localStorage.setItem(HOME_SCREEN_HINT_CLOSED_KEY, 'closed')
  } catch {
    // over its quota or blocked: closed for this page, back at the next one
  }
}
