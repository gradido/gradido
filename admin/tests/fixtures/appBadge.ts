// AI-GENERATED — not an architecture reference
import type { Page } from '@playwright/test'

type Recorded = { appBadges: number[] }

/**
 * The icon of the installed app, recorded (utils/appBadge): every number the page puts on it, in
 * order, 0 where it takes the number away. `installed` opens the admin as in the app's own window
 * (display-mode standalone); without it as in a tab of the browser, which has the API as well.
 */
export const recordAppBadge = (page: Page, { installed = true } = {}) =>
  page.addInitScript((standalone) => {
    const badges: number[] = []
    Object.assign(window, { appBadges: badges })
    Object.defineProperty(navigator, 'setAppBadge', {
      configurable: true,
      value: async (count: number) => {
        badges.push(count)
      },
    })
    Object.defineProperty(navigator, 'clearAppBadge', {
      configurable: true,
      value: async () => {
        badges.push(0)
      },
    })
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query: string) =>
      query === '(display-mode: standalone)'
        ? ({
            matches: standalone,
            media: query,
            onchange: null,
            addListener: () => undefined,
            removeListener: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            dispatchEvent: () => false,
          } as MediaQueryList)
        : matchMedia(query)
  }, installed)

/** Every number put on the icon so far, in order. */
export const appBadges = (page: Page) =>
  page.evaluate(() => [...(window as unknown as Recorded).appBadges])

/** What stands on the icon now: the number put on it last, null where none was ever put on. */
export const appBadge = (page: Page) =>
  page.evaluate(() => (window as unknown as Recorded).appBadges.at(-1) ?? null)
