// AI-GENERATED — not an architecture reference
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeHomeScreenHint,
  HOME_SCREEN_HINT_CLOSED_KEY,
  homeScreenHintClosed,
  homeScreenHintWanted,
  inAppBrowser,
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
// the browsers other apps bring for their links, as they name themselves
const IPHONE_INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 385.0.0.38.81 (iPhone15,2; iOS 18_5; de_DE; de; scale=3.00; 1179x2556; 734297648)'
const IPHONE_FACEBOOK =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 [FBAN/FBIOS;FBAV/512.0.0.43.109;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBLC/de_DE;FBOP/5]'
// the view any app builds into itself, without a name: and the home screen app sends the same
const IPHONE_APP_VIEW =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ANDROID_INSTAGRAM =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36 Instagram 358.0.0.51.97 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 7; panther; panther; de_DE; 667458301)'
const ANDROID_APP_VIEW =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36'
// real browsers that name no Safari: only the views of an iPhone are told apart by its absence
const DESK_FIREFOX =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0'
const ANDROID_FIREFOX = 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0'
// a browser that dresses up as a real one, and names its app nonetheless
const ANDROID_FACEBOOK_DRESSED =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.52.82;]'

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

  describe('the browser another app brings for its links', () => {
    it.each([
      ['Instagram on an iPhone', IPHONE_INSTAGRAM],
      ['Facebook on an iPhone', IPHONE_FACEBOOK],
      ['the view of any app on an iPhone', IPHONE_APP_VIEW],
      ['Instagram on Android', ANDROID_INSTAGRAM],
      ['the view of any app on Android', ANDROID_APP_VIEW],
      ['Facebook dressed up as Chrome', ANDROID_FACEBOOK_DRESSED],
    ])('is told apart: %s', (_, userAgent) => {
      openOn(userAgent, 5)
      expect(inAppBrowser()).toBe(true)
    })

    it.each([
      ['Safari on an iPhone', IPHONE_SAFARI, 5],
      ['Chrome on an iPhone', IPHONE_CHROME, 5],
      ['Safari on an iPad', DESK_SAFARI, 5],
      ['Safari on a Mac', DESK_SAFARI, 0],
      ['Chrome on Android', ANDROID_CHROME, 5],
      ['Firefox on a Mac', DESK_FIREFOX, 0],
      ['Firefox on Android', ANDROID_FIREFOX, 5],
    ])('takes a real browser for what it is: %s', (_, userAgent, touchPoints) => {
      openOn(userAgent, touchPoints)
      expect(inAppBrowser()).toBe(false)
    })

    it('is not the app of the home screen, which names no Safari either', () => {
      openOn(IPHONE_APP_VIEW, 5)
      navigator.standalone = true
      expect(inAppBrowser()).toBe(false)
    })
  })
})
