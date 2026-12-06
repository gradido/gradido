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

/** An iPhone or iPad: iPadOS asks for the pages of the desk and names itself a Mac, told apart from
 * one by its touch screen. */
const appleTouchDevice = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** The app itself: from the home screen of an iPhone, or the window of an installed app. */
const installedApp = () =>
  navigator.standalone === true ||
  window.matchMedia?.('(display-mode: standalone)').matches === true

/**
 * Whether this tab offers the way onto the home screen, closed or not: on an iPhone or iPad, and not
 * in the app of the home screen itself.
 */
export const homeScreenHintWanted = () => appleTouchDevice() && !installedApp()

/**
 * The apps that name themselves in the browser they bring: Instagram, Facebook and its Messenger,
 * TikTok. Most of them are also caught by the two rules below; the names hold where an app dresses
 * its browser up as a real one.
 */
const NAMED_APPS = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview/

/**
 * The page is open in the browser another app brings for its links, rather than in the device's own
 * (Bernd, 06.12.2026): Instagram, Facebook and the like. Neither way onto the device works there --
 * no share menu with the home screen, no install offer -- so the hint sends the member to the real
 * browser instead of showing steps that are not there.
 *
 * On an iPhone or iPad every real browser names Safari (Chrome and Firefox too); the view an app
 * builds into itself leaves it out. On Android that view adds `wv`. Not caught: Chrome's custom tab,
 * which Telegram on Android opens by default (it is Chrome itself, with Chrome's sign-in), and
 * Safari's view inside an app, which names Safari like Safari does.
 */
export const inAppBrowser = () => {
  const userAgent = navigator.userAgent
  if (installedApp()) return false
  return (
    NAMED_APPS.test(userAgent) ||
    (appleTouchDevice() && !/Safari\//.test(userAgent)) ||
    /Android.*; wv\)/.test(userAgent)
  )
}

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
