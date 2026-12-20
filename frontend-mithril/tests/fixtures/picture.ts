// AI-GENERATED — not an architecture reference
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test'

/**
 * Holds the Mithril wallet to the picture the old wallet shows at this point of a spec: the old
 * wallet's run takes it (tests/pictures, not checked in), the new wallet's run is compared with
 * it. `mask` is covered in both: what differs for a reason, as the port in an address. `new` runs after `old`, and `new-phone` after `old-phone` (playwright.config.ts).
 */
// the same file for both wallets: only desk and phone differ
const fileOf = (info: TestInfo, name: string) =>
  `${name}${info.project.name.endsWith('-phone') ? '-phone' : ''}.png`

// what stands in the place of the fonts and the images until they are loaded is no picture
// of the wallet
const loaded = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => [...document.images].every((image) => image.complete))
}

export const samePicture = async (
  page: Page,
  info: TestInfo,
  name: string,
  mask: Locator[] = [],
) => {
  // from the top: what is fixed to the window (the picture beside the form) stands in a
  // picture of the whole page where the page was scrolled to
  await page.evaluate(() => scrollTo(0, 0))
  const file = fileOf(info, name)
  if (info.project.name.startsWith('old')) {
    await loaded(page)
    // in CSS pixels, as toHaveScreenshot takes its own: a phone has more than one to each
    await page.screenshot({
      path: info.snapshotPath(file),
      fullPage: true,
      animations: 'disabled',
      scale: 'css',
      mask,
    })
  } else {
    await expect(page).toHaveScreenshot(file, { fullPage: true, mask })
  }
}

/**
 * `samePicture` of one element: where the page around it is not the same in both wallets yet
 * (the frame for members, around pages of later steps).
 */
export const sameElementPicture = async (
  element: Locator,
  info: TestInfo,
  name: string,
  mask: Locator[] = [],
) => {
  const file = fileOf(info, name)
  const page = element.page()
  // a window's round corners show what lies behind it: the backdrop alone, not the page
  await page.addStyleTag({ content: '.modal-backdrop { opacity: 1 !important }' })
  // measured once fonts and images are there: a late one moves what stands under it
  await loaded(page)
  // from the top: where the page stood decides which end of an element higher than the window is seen
  await page.evaluate(() => scrollTo(0, 0))
  await element.scrollIntoViewIfNeeded()
  // a window still sliding in: the old wallet's picture would take the end of the slide in the
  // place measured at its start
  let measured: string | undefined
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await element.boundingBox())
        const still = now === measured
        measured = now
        return still
      },
      { intervals: [100] },
    )
    .toBe(true)
  // The window's part where the element stands, not the element's own picture: on a phone a
  // row reaches past the edge of the window (its gutter), and Chromium then takes the
  // element's picture from the top of the page.
  const clip = await element.boundingBox()
  if (!clip) {
    throw new Error(`${name}: the element is not drawn`)
  }
  if (info.project.name.startsWith('old')) {
    await page.screenshot({
      path: info.snapshotPath(file),
      animations: 'disabled',
      scale: 'css',
      clip,
      mask,
    })
  } else {
    await expect(page).toHaveScreenshot(file, { clip, mask })
  }
}
