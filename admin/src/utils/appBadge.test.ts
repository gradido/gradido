// AI-GENERATED — not an architecture reference

import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test'
import { appBadgeShown, showAppBadge } from './appBadge'

/**
 * Only the admin in the window of the installed app writes the number on its icon, never a tab --
 * as the wallet (frontend/src/utils/appBadge.js). The number written last is kept in the module:
 * the tests below run in order, each with numbers the one before did not leave on the icon.
 */
describe('appBadge', () => {
  // no browser here: the window and the badge are the test's own
  let displayMode = 'browser'
  const own = {
    matchMedia: (query: string) => ({
      matches: query === '(display-mode: standalone)' && displayMode === 'standalone',
    }),
  }
  Object.assign(globalThis, { window: own })
  const set = mock((_count?: number) => Promise.resolve())
  const clear = mock(() => Promise.resolve())
  const give = (key: string, value: unknown) =>
    Object.defineProperty(navigator, key, { configurable: true, value })
  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'window')
    for (const key of ['setAppBadge', 'clearAppBadge', 'standalone']) {
      Reflect.deleteProperty(navigator, key)
    }
  })

  beforeEach(() => {
    displayMode = 'browser'
    set.mockReset()
    set.mockImplementation(() => Promise.resolve())
    clear.mockReset()
    clear.mockImplementation(() => Promise.resolve())
    give('setAppBadge', set)
    give('clearAppBadge', clear)
    give('standalone', undefined)
  })

  it('puts nothing on the icon from a tab', () => {
    expect(appBadgeShown()).toBe(false)
    showAppBadge(3)
    expect(set).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
  })

  it('puts the number on the icon of the installed app, and takes it away at 0', () => {
    displayMode = 'standalone'
    showAppBadge(3)
    expect(set).toHaveBeenCalledWith(3)
    showAppBadge(0)
    expect(clear).toHaveBeenCalledTimes(1)
  })

  // the bar writes with every redraw: every key typed in a form would ask the browser again
  it('writes a number once, however often the bar is drawn', () => {
    displayMode = 'standalone'
    showAppBadge(4)
    showAppBadge(4)
    expect(set).toHaveBeenCalledTimes(1)
  })

  // Safari refuses it until notifications are allowed
  it('lets a refusal go, and tries the number again with the next write', async () => {
    displayMode = 'standalone'
    set.mockImplementation(async () => {
      throw new Error('NotAllowedError')
    })
    showAppBadge(5)
    await Promise.resolve()
    await Promise.resolve()
    showAppBadge(5)
    expect(set).toHaveBeenCalledTimes(2)
  })

  it('puts the number on the icon of the app on the home screen of an iPhone', () => {
    give('standalone', true)
    showAppBadge(6)
    expect(set).toHaveBeenCalledWith(6)
  })

  it('puts nothing anywhere where the browser has no such API', () => {
    displayMode = 'standalone'
    give('setAppBadge', undefined)
    expect(appBadgeShown()).toBe(false)
    showAppBadge(7)
    expect(clear).not.toHaveBeenCalled()
  })
})
