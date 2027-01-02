// AI-GENERATED — not an architecture reference
// The member's own picture: set, changed and taken away at the face in the navbar.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/graphql'
import { CHOSEN_PICTURE, FACE, sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const face = (page: Page) => page.locator('button.avatar-button:visible')
// by its head: the old wallet's window has no name
const window_ = (page: Page, title: string) =>
  page.locator('.modal-content').filter({ has: page.getByRole('heading', { name: title }) })

test('sets the picture chosen, and shows it', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'overview', { setUserAvatar: true })
  // the letters of the user name, which every member has (`bibi`)
  await expect(face(page)).toHaveText('BI')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  const apply = cropper.getByRole('button', { name: text('avatar.apply') })
  await expect(apply).toBeDisabled()
  await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
  await expect(apply).toBeEnabled()
  // the picture at rest: the preview sharp, what is sent measured
  await expect(cropper.locator('.avatar-measure')).not.toBeEmpty()
  // the picture in its frame: the window is the wallet's one window (old: an AppModal of its own)
  await sameElementPicture(cropper.locator('.avatar-frame'), info, 'avatar-cropper')
  await apply.click()
  await expect(cropper).toBeHidden()
  const [sent] = graphql.sentFor('setUserAvatar')
  // two JPEGs: the small picture lists show, the large one a click on it shows
  expect(sent.variables.avatarSmall).toMatch(/^\/9j\//)
  expect(sent.variables.avatarFull).toMatch(/^\/9j\//)
  await expect(face(page).locator('img')).toHaveAttribute(
    'src',
    `data:image/jpeg;base64,${sent.variables.avatarSmall}`,
  )
})

test('stays open while the picture is stored, and cannot be closed meanwhile', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet closes the window at once')
  const stored = Promise.withResolvers<unknown>()
  await enterWallet(page, graphql, 'overview', { setUserAvatar: () => stored.promise })
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
  await cropper.getByRole('button', { name: text('avatar.apply') }).click()
  await expect(cropper.getByRole('button', { name: text('form.cancel') })).toBeDisabled()
  await expect(cropper.locator('.btn-close')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(cropper).toBeVisible()
  stored.resolve(true)
  await expect(cropper).toBeHidden()
})

test('moves the picture with the arrow keys as well', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet moves it by dragging only')
  await enterWallet(page, graphql, 'overview')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
  await expect(cropper.getByRole('button', { name: text('avatar.apply') })).toBeEnabled()
  await expect(cropper.getByRole('slider', { name: text('avatar.size') })).toBeEnabled()
  const preview = cropper.locator('canvas')
  const shown = () => preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const before = await shown()
  const frame = cropper.getByRole('group', { name: text('avatar.frame') })
  await frame.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(shown).not.toBe(before)
})

test('shows the next picture chosen, also before the first one moved', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  const file = cropper.locator('input[type="file"]:not([capture])')
  await file.setInputFiles(CHOSEN_PICTURE)
  await expect(cropper.locator('.avatar-measure')).not.toBeEmpty()
  const preview = cropper.locator('canvas').first()
  const shown = () => preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const first = await shown()
  await file.setInputFiles({
    name: 'face.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(FACE, 'base64'),
  })
  await expect.poll(shown).not.toBe(first)
})

test('keeps a zoom made while the picture is held', async ({ page, graphql }, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'a phone has no wheel')
  await enterWallet(page, graphql, 'overview')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
  // by its place: the old wallet's slider has no name
  const size = cropper.locator('.avatar-size input[type="range"]')
  await expect(size).toBeEnabled()
  const unzoomed = await size.inputValue()
  const preview = cropper.locator('canvas').first()
  const shown = () => preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const box = await cropper.locator('.avatar-frame').boundingBox()
  if (!box) {
    throw new Error('the frame is not in sight')
  }
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 5, y)
  await page.mouse.wheel(0, -200)
  await expect(size).not.toHaveValue(unzoomed)
  const zoomed = await size.inputValue()
  const beforeMove = await shown()
  await page.mouse.move(x + 20, y + 10)
  // the move is drawn: the slider has been drawn with it
  await expect.poll(shown).not.toBe(beforeMove)
  await expect(size).toHaveValue(zoomed)
  await page.mouse.up()
})

test('sends the section shown, also the moment after it moved', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet moves it by dragging only')
  await page.clock.install()
  await enterWallet(page, graphql, 'overview', { setUserAvatar: true })
  const sent = async (move: boolean) => {
    await face(page).click()
    const cropper = page.locator('.modal-content')
    await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
    const apply = cropper.getByRole('button', { name: text('avatar.apply') })
    await expect(apply).toBeEnabled()
    if (move) {
      // the time stands: the moved picture has no time to rest
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
      await cropper.getByRole('group', { name: text('avatar.frame') }).focus()
      await page.keyboard.press('ArrowRight')
    }
    await apply.click()
    // and runs again: the wallet draws with the clock
    await page.clock.resume()
    await expect(cropper).toBeHidden()
    return graphql.sentFor('setUserAvatar').at(-1)?.variables.avatarSmall
  }
  const still = await sent(false)
  expect(await sent(true)).not.toBe(still)
})

test('says what is no picture it can open, and takes nothing', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  await cropper
    .locator('input[type="file"]:not([capture])')
    .setInputFiles({ ...CHOSEN_PICTURE, buffer: Buffer.from('no picture') })
  await expect(cropper).toContainText(text('avatar.error-format'))
  await expect(cropper.getByRole('button', { name: text('avatar.apply') })).toBeDisabled()
})

test('takes the picture away once asked twice, and shows the letters again', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', { removeUserAvatar: true }, bibi({ avatar: FACE }))
  await expect(face(page).locator('img')).toHaveAttribute('src', `data:image/jpeg;base64,${FACE}`)
  await face(page).click()
  const cropper = window_(page, text('avatar.change'))
  await cropper.getByRole('button', { name: text('avatar.remove') }).click()
  await expect(cropper).toContainText(text('avatar.remove-question'))
  expect(graphql.sentFor('removeUserAvatar')).toHaveLength(0)
  await cropper.getByRole('button', { name: text('avatar.remove-confirm') }).click()
  await expect(cropper).toBeHidden()
  await expect(page.getByText(text('avatar.removed'))).toBeVisible()
  expect(graphql.sentFor('removeUserAvatar')).toHaveLength(1)
  await expect(face(page)).toHaveText('BI')
})
