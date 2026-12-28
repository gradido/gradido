// AI-GENERATED — not an architecture reference
import m from 'mithril'

/**
 * Back to the page of the wallet before this one. Where the wallet started here there is none: on
 * to the overview, which asks for the sign-in. A page of the wallet is an entry of this document
 * (the Navigation API's `sameDocument`): not another site, and not the admin interface either,
 * which may share the origin. `history.length` counts every site the tab has shown.
 * shortcut: a browser without the API goes to the overview, until TypeScript's lib.dom types it
 */
export function backOrOverview() {
  const { navigation } = window as {
    navigation?: {
      currentEntry: { index: number } | null
      entries(): { sameDocument: boolean }[]
    }
  }
  const index = navigation?.currentEntry?.index ?? 0
  if (index > 0 && navigation?.entries()[index - 1]?.sameDocument) {
    history.back()
  } else {
    m.route.set('/overview')
  }
}
