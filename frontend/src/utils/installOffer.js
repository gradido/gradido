// AI-GENERATED — not an architecture reference

/**
 * The browser's offer to install the wallet as an app (Bernd, 05.12.2026): Chrome and Edge on
 * Android and on the desk announce it with `beforeinstallprompt` once the page qualifies, and a
 * button hands it on: under the sign-in form, on the overview and in the settings
 * (components/Auth/HomeScreenHint.tsx). Safari and Firefox announce nothing; the iPhone gets its
 * written way instead (utils/homeScreenHint.js).
 *
 * The announcement comes once per page load, whenever the browser decides, often before the
 * sign-in page is drawn: it is caught when the wallet starts, and kept here until it is used.
 */

let offer = null
const watchers = new Set()
const changed = () => {
  for (const watcher of watchers) watcher()
}

/** Catches the offer from here on; called once, when the wallet starts. */
export const catchInstallOffer = () => {
  window.addEventListener('beforeinstallprompt', (event) => {
    // the wallet offers it with its own button; without this, Chrome on Android shows its own bar
    event.preventDefault()
    offer = event
    changed()
  })
  window.addEventListener('appinstalled', () => {
    offer = null
    changed()
  })
}

/** The browser offers to install the wallet, now. */
export const installOffered = () => offer !== null

/** Calls `watcher` whenever the offer comes or goes; returns the way to stop. */
export const watchInstallOffer = (watcher) => {
  watchers.add(watcher)
  return () => watchers.delete(watcher)
}

/**
 * Opens the browser's own dialog to install. The offer holds for one dialog only, whatever is
 * answered there; the browser may offer again at a later page load.
 */
export const install = () => {
  offer.prompt()
  offer = null
  changed()
}
