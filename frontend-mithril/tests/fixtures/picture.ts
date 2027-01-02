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
  // a box still sliding open: scrolled to while it slides, the picture takes as much of it as fit
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) => !(animation instanceof CSSTransition) || animation.playState !== 'running',
      ),
  )
  // from the top: where the page stood decides which end of an element higher than the window is seen
  await page.evaluate(() => scrollTo(0, 0))
  await element.scrollIntoViewIfNeeded()
  // Still at rest, and nothing sliding, both at once: a box that opens a frame after the click
  // (the old wallet's collapse) slides only after a first look found nothing running, and a
  // page that draws no frame under load holds a sliding box at one place for a while. A
  // picture of it would take the end of the slide in a place measured halfway.
  let measured: string | undefined
  await expect
    .poll(
      async () => {
        const sliding = await page.evaluate(() =>
          document
            .getAnimations()
            .some(
              (animation) =>
                animation instanceof CSSTransition && animation.playState === 'running',
            ),
        )
        const now = JSON.stringify(await element.boundingBox())
        const still = now === measured && !sliding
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

/** A member's face as the server answers it: a JPEG of 8 by 8 pixels, in base64. */
export const FACE =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCUAyjf/9k='
/** Another face: the one the member keeps of somebody. */
export const KEPT_FACE =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAgX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCeACO//9k='
/** A picture as the member chooses it on their device: wider than high, its colour changing across. */
export const CHOSEN_PICTURE = {
  name: 'face.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwEAIAAAB+uTcLAAABBklEQVR42u3RzXHDIBQA4SRixo1A+dCD65FKAD0fkGLFds572e/E6OchtN8R9/vtNkrUZeslWlp73ms61yVq2nrZa1pHiZa2nqOmtZe9pa2XuY52PtNz1GUbx7uXOfk553w+alrHnHPcfZtWoi3HjuPvjnPaZfJzx3Gdky9zyuuXj/w755+znJPHy1mWD2eZ65Hfr3/4Dy2t85//fAllAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYAaAGQBmAJgBYA9eBu9Qvja8RgAAAABJRU5ErkJggg==',
    'base64',
  ),
}

/** The chosen picture as it is sent with a message: a JPEG of its size. */
export const SENT_PICTURE = { data: expect.stringMatching(/^\/9j\//), width: 64, height: 48 }

/** Pastes the chosen picture into `field`, as a screenshot is. */
export const pastePicture = (field: Locator) =>
  field.evaluate(
    (element, bytes) => {
      const clipboard = new DataTransfer()
      clipboard.items.add(new File([new Uint8Array(bytes)], 'shot.png', { type: 'image/png' }))
      element.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }),
      )
    },
    [...CHOSEN_PICTURE.buffer],
  )
