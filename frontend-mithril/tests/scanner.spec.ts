// AI-GENERATED — not an architecture reference
// The scanner: what it does with a code in the picture or typed by hand, and where there is no
// camera. The member's own code is the picture it reads.
import type { Page } from '@playwright/test'
import { BIBI } from '../test/member'
import { expect, holdClock, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

declare global {
  interface Window {
    /** the code in front of the camera, read by the browser's own detector */
    codeInPicture?: string
    /** what the camera shows, for the detector the wallet brings itself */
    cameraPicture?: HTMLImageElement
    camera: { track?: MediaStreamTrack; letIn?: () => void }
  }
}

const part = (page: Page, name: string) => page.getByTestId(`scanner-${name}`)
const FOREIGN = 'https://markt.example.org/dk/AbC123'

/**
 * A camera showing `cameraPicture`, in a browser whose own detector reads `codeInPicture`, throws
 * at every look, or is not there.
 */
const withCamera = (page: Page, detector: 'reads' | 'throws' | 'none' = 'reads') =>
  page.addInitScript((detector) => {
    window.camera = {}
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 480
      const context = canvas.getContext('2d')
      setInterval(() => {
        context?.fillRect(0, 0, 1, 1)
        if (window.cameraPicture) {
          context?.drawImage(window.cameraPicture, 0, 0, 480, 480)
        }
      }, 50)
      const stream = canvas.captureStream(20)
      window.camera.track = stream.getTracks()[0]
      return stream
    }
    Object.assign(window, {
      BarcodeDetector:
        detector !== 'none'
          ? class {
              static getSupportedFormats = async () => ['qr_code']
              detect = async () => {
                if (detector === 'throws') {
                  throw new DOMException('no service', 'NotSupportedError')
                }
                return window.codeInPicture ? [{ rawValue: window.codeInPicture }] : []
              }
            }
          : undefined,
    })
  }, detector)

const withoutCamera = (page: Page, name: 'NotAllowedError' | 'NotFoundError') =>
  page.addInitScript((name) => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('', name)
    }
  }, name)

const holdIn = (page: Page, code?: string) =>
  page.evaluate((held) => {
    window.codeInPicture = held
  }, code)

/** The tab goes out of sight, or comes back. */
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: hidden ? 'hidden' : 'visible',
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

const cameraState = (page: Page) => page.evaluate(() => window.camera.track?.readyState)

// the page behind a cheque of this community is not what is shown here
test.beforeEach(({ graphql }) => graphql.letGo(['queryTransactionLink']))

test('shows the picture, and where to hold the code', async ({ page, graphql }, info) => {
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await expect.poll(() => cameraState(page)).toBe('live')
  await expect(part(page, 'hint')).toHaveText(text('scanner.hint'))
  await expect(part(page, 'permission-hint')).toHaveCount(0)
  await sameElementPicture(page.locator('.scanner'), info, 'scanner', [page.locator('video')])
  // the question for the camera comes anew with every start: from the second on, how to end it
  await page.reload()
  await expect(part(page, 'permission-hint')).toBeVisible()
})

test('opens a code of this community at once, and lets go of the camera', async ({
  page,
  graphql,
}) => {
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await holdIn(page, `${new URL(page.url()).origin}/redeem/f00ba1?from=elsewhere`)
  await expect(page).toHaveURL(/\/redeem\/f00ba1$/)
  expect(await cameraState(page)).toBe('ended')
})

test('asks before it opens a code of another community', async ({ page, graphql }, info) => {
  await page.clock.install()
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await holdIn(page, FOREIGN)
  await expect(part(page, 'foreign')).toContainText(text('scanner.foreign.thank-you-card'))
  await expect(part(page, 'foreign-host')).toHaveText('markt.example.org')
  await sameElementPicture(page.locator('.scanner'), info, 'scanner-foreign', [
    page.locator('video'),
  ])
  // "no", with the card still in the picture: it stays quiet for three seconds, counted on a
  // clock that stands still meanwhile
  await holdClock(page)
  await part(page, 'foreign-continue').click()
  await page.clock.runFor(2_500)
  await expect(part(page, 'foreign')).toHaveCount(0)
  await page.clock.resume()
  await expect(part(page, 'foreign')).toBeVisible()
  await page.route('https://markt.example.org/**', (route) => route.fulfill({ body: 'market' }))
  await part(page, 'foreign-open').click()
  await expect(page).toHaveURL(FOREIGN)
})

test('says so of what is no code of Gradido, and reads on', async ({ page, graphql }) => {
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await holdIn(page, 'https://example.org/dk/AbC123/more')
  await expect(part(page, 'unknown')).toHaveText(text('scanner.no-gradido-code'))
  await holdIn(page, `${new URL(page.url()).origin}/redeem/f00ba1`)
  await expect(page).toHaveURL(/\/redeem\/f00ba1$/)
})

test('lets go of the camera where the tab stays out of sight', async ({ page, graphql }) => {
  await page.clock.install()
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await expect.poll(() => cameraState(page)).toBe('live')
  // a look at another app: nothing is read, and the camera stays
  await setHidden(page, true)
  await holdIn(page, FOREIGN)
  await page.clock.fastForward(20_000)
  await settled(page)
  await expect(part(page, 'foreign')).toHaveCount(0)
  expect(await cameraState(page)).toBe('live')
  await holdIn(page)
  await setHidden(page, false)
  await setHidden(page, true)
  await page.clock.fastForward(31_000)
  expect(await cameraState(page)).toBe('ended')
  await setHidden(page, false)
  await expect.poll(() => cameraState(page)).toBe('live')
  await holdIn(page, FOREIGN)
  await expect(part(page, 'foreign')).toBeVisible()
})

test('lets go of a camera that comes after the page was left', async ({ page, graphql }) => {
  await withCamera(page)
  await page.addInitScript(() => {
    const open = navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia = (asked) =>
      new Promise((resolve) => {
        window.camera.letIn = () => resolve(open(asked))
      })
  })
  await enterWallet(page, graphql, 'support/write')
  await page
    .getByTestId(/^(navbar|sidebar)-scanner$/)
    .filter({ visible: true })
    .click()
  await expect.poll(() => page.evaluate(() => window.camera.letIn !== undefined)).toBe(true)
  await page.evaluate(() => history.back())
  await expect(page.locator('.scanner')).toHaveCount(0)
  await page.evaluate(() => window.camera.letIn?.())
  await expect.poll(() => cameraState(page)).toBe('ended')
})

test('takes a code typed by hand, and reads none meanwhile', async ({ page, graphql }, info) => {
  await page.clock.install()
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await part(page, 'manual-open').click()
  const typed = page.getByLabel(text('scanner.manual.label'))
  await expect(typed).toHaveAttribute('autocapitalize', 'none')
  await sameElementPicture(page.locator('.scanner'), info, 'scanner-manual', [
    page.locator('video'),
    // the Mithril wallet locks the button until the code fits
    part(page, 'manual-submit'),
  ])
  await holdIn(page, FOREIGN)
  // several looks of the camera
  await page.clock.runFor(500)
  await settled(page)
  await expect(part(page, 'foreign')).toHaveCount(0)
  await holdIn(page)
  await typed.fill('Vielen Dank!')
  // also where it is locked: the click tells what is wrong
  await part(page, 'manual-submit').click({ force: true })
  await expect(page.getByText(text('scanner.manual.invalid'))).toBeVisible()
  await typed.fill(FOREIGN)
  await part(page, 'manual-submit').click()
  await expect(part(page, 'manual')).toHaveCount(0)
  await part(page, 'foreign-continue').click()
  await part(page, 'manual-open').click()
  await part(page, 'manual-close').click()
  await holdIn(page, `${new URL(page.url()).origin}/redeem/f00ba1`)
  await expect(page).toHaveURL(/\/redeem\/f00ba1$/)
})

for (const [name, title] of [
  ['NotAllowedError', text('scanner.denied.title')],
  ['NotFoundError', text('scanner.unavailable.title')],
] as const) {
  test(`offers the two other ways on ${name}`, async ({ page, graphql }, info) => {
    await withoutCamera(page, name)
    await page.addInitScript(
      ([key, amount]) => localStorage.setItem(key, amount),
      [`calculator-parked-amount:${BIBI}`, JSON.stringify({ amount: 15, at: Date.now() })],
    )
    await enterWallet(page, graphql, 'scan')
    await expect(part(page, 'denied')).toContainText(title)
    await expect(part(page, 'parked-waiting')).toBeVisible()
    await sameElementPicture(page.locator('.scanner'), info, `scanner-${name}`, [
      // a placeholder in the old wallet's field, the locked button in the Mithril wallet
      page.locator('.scanner form'),
    ])
    await page.getByLabel(text('scanner.manual.label')).fill('redeem/f00ba1')
    await part(page, 'manual-submit').click()
    await expect(page).toHaveURL(/\/redeem\/f00ba1$/)
  })
}

test('lets go of the camera while a code is typed', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet keeps the camera open')
  await withCamera(page)
  await enterWallet(page, graphql, 'scan')
  await expect.poll(() => cameraState(page)).toBe('live')
  await part(page, 'manual-open').click()
  await expect.poll(() => cameraState(page)).toBe('ended')
  // not for the question about the code typed either, only to scan on
  await page.getByLabel(text('scanner.manual.label')).fill(FOREIGN)
  await part(page, 'manual-submit').click()
  await expect(part(page, 'foreign-host')).toHaveText('markt.example.org')
  expect(await cameraState(page)).toBe('ended')
  await part(page, 'foreign-continue').click()
  await expect.poll(() => cameraState(page)).toBe('live')
})

test('loads its detector again where that failed', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet says there is no camera')
  await withCamera(page, 'none')
  await page.route('**/*.wasm', (route) => route.abort())
  await enterWallet(page, graphql, 'scan')
  await expect(part(page, 'denied')).toContainText(text('wait.failed'))
  await expect.poll(() => cameraState(page)).not.toBe('live')
  await page.unroute('**/*.wasm')
  const loaded = page.waitForResponse('**/*.wasm')
  await part(page, 'retry').click()
  expect((await loaded).ok()).toBe(true)
  await expect(part(page, 'hint')).toBeVisible()
  await expect.poll(() => cameraState(page)).toBe('live')
})

// With the detector the wallet brings: for browsers without one (Firefox, Safari), and for those
// whose own never works.
for (const detector of ['none', 'throws'] as const) {
  test(`reads the code the page of the own Gradido card shows (own detector: ${detector})`, async ({
    page,
    graphql,
  }, info) => {
    await withCamera(page, detector)
    await enterWallet(page, graphql, 'my-gradido-card')
    const code = page.getByTestId('own-code-picture')
    await expect(code).toHaveAttribute('alt', text('pageTitle.my-gradido-card'))
    await sameElementPicture(page.locator('.own-code-view'), info, 'my-gradido-card', [
      code,
      page.getByTestId('gradido-address-host'),
      // the Mithril wallet's arrow has one tone on all three tools
      page.getByRole('button', { name: text('back'), exact: true }),
    ])
    const picture = await code.getAttribute('src')
    await page.goto('scan')
    await page.evaluate((source) => {
      const image = new Image()
      image.onload = () => {
        window.cameraPicture = image
      }
      image.src = source ?? ''
    }, picture)
    await expect(page).toHaveURL(/\/u\/[\w-]+$/)
  })
}
