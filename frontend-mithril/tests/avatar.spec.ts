// AI-GENERATED — not an architecture reference
// The member's own picture: set, changed and taken away at the face in the navbar.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/graphql'
import { CHOSEN_PICTURE, FACE } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const face = (page: Page) => page.locator('button.avatar-button:visible')
// by its head: the old wallet's window has no name
const window_ = (page: Page, title: string) =>
  page.locator('.modal-content').filter({ has: page.getByRole('heading', { name: title }) })

test('sets the picture chosen, and shows it', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', { setUserAvatar: true })
  await expect(face(page)).toHaveText('BB')
  await face(page).click()
  const cropper = window_(page, text('avatar.set'))
  const apply = cropper.getByRole('button', { name: text('avatar.apply') })
  await expect(apply).toBeDisabled()
  await cropper.locator('input[type="file"]:not([capture])').setInputFiles(CHOSEN_PICTURE)
  await expect(apply).toBeEnabled()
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
  await expect(face(page)).toHaveText('BB')
})
