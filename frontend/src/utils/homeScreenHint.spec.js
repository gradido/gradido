// AI-GENERATED — not an architecture reference
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeHomeScreenHint,
  HOME_SCREEN_HINT_CLOSED_KEY,
  homeScreenHintClosed,
  homeScreenHintWanted,
} from './homeScreenHint'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1'
// what an iPad sends by default, and every Mac with Safari
const DESK_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'

/** The device the page is opened on: what it names itself, and how many fingers it takes. */
const openOn = (userAgent, touchPoints = 0) => {
  Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => userAgent })
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, get: () => touchPoints })
}

describe('homeScreenHint', () => {
  afterEach(() => {
    delete navigator.userAgent
    delete navigator.maxTouchPoints
    delete navigator.standalone
    delete window.matchMedia
    localStorage.clear()
  })

  describe('is wanted', () => {
    it('in a tab of Safari on an iPhone', () => {
      openOn(IPHONE_SAFARI, 5)
      expect(homeScreenHintWanted()).toBe(true)
    })

    it('in a tab of another browser on an iPhone, which puts pages onto the home screen too', () => {
      openOn(IPHONE_CHROME, 5)
      expect(homeScreenHintWanted()).toBe(true)
    })

    it('on an iPad, which names itself a Mac but takes several fingers', () => {
      openOn(DESK_SAFARI, 5)
      expect(homeScreenHintWanted()).toBe(true)
    })
  })

  describe('is not wanted', () => {
    it('on a Mac', () => {
      openOn(DESK_SAFARI, 0)
      expect(homeScreenHintWanted()).toBe(false)
    })

    it('on Android, where Chrome offers the app itself', () => {
      openOn(ANDROID_CHROME, 5)
      expect(homeScreenHintWanted()).toBe(false)
    })

    it('in the app of the home screen itself', () => {
      openOn(IPHONE_SAFARI, 5)
      navigator.standalone = true
      expect(homeScreenHintWanted()).toBe(false)
    })

    it('in the window of an installed app', () => {
      openOn(DESK_SAFARI, 5)
      window.matchMedia = vi.fn((query) => ({ matches: query === '(display-mode: standalone)' }))
      expect(homeScreenHintWanted()).toBe(false)
    })
  })

  describe('closed', () => {
    it('is open until closed, and closed for good on this device', () => {
      expect(homeScreenHintClosed()).toBe(false)
      closeHomeScreenHint()
      expect(homeScreenHintClosed()).toBe(true)
      // the entry the Mithril wallet reads (store/homeScreenHint.ts there)
      expect(localStorage.getItem(HOME_SCREEN_HINT_CLOSED_KEY)).toBe('closed')
    })

    it('is open, and closing fails nowhere, where the storage refuses', () => {
      const refuse = () => {
        throw new Error('blocked')
      }
      const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
      const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
      expect(() => closeHomeScreenHint()).not.toThrow()
      expect(homeScreenHintClosed()).toBe(false)
      getItem.mockRestore()
      setItem.mockRestore()
    })
  })
})
