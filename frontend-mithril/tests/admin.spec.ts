// AI-GENERATED — not an architecture reference
// The way to the admin interface, for a moderator: from the menu, and back to the page of the
// admin interface that sent them here (`?admin=`).
import type { Page } from '@playwright/test'
import { expect, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const moderator = bibi({ role: 'MODERATOR' })
// On the wallet's origin in the specs: both apps share the token, and the address names none --
// the old wallet leaves an empty `token=` in it.
const ADMIN = /\/admin\/authenticate(\?token=)?/

// the admin interface is not served here: its sign-in page stands for it
const admin = (page: Page) =>
  page.route('**/admin/**', (route) => route.fulfill({ contentType: 'text/html', body: 'admin' }))

test('leads a moderator from the menu to the admin interface, signed in', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the menu in its drawer')
  await admin(page)
  await enterWallet(page, graphql, 'overview', {}, moderator)
  await page.locator('.main-sidebar').getByText(text('navigation.admin_area')).click()
  await expect(page).toHaveURL(new RegExp(`${ADMIN.source}$`))
  expect(await page.evaluate(() => localStorage.getItem('auth-token'))).not.toBeNull()
})

test('shows no way to the admin interface to a member without a role', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the menu in its drawer')
  await enterWallet(page, graphql, 'overview')
  await expect(page.locator('.main-sidebar')).not.toContainText(text('navigation.admin_area'))
})

test('leads back to the page of the admin interface the moderator came from', async ({
  page,
  graphql,
}, info) => {
  await admin(page)
  await enterWallet(page, graphql, 'transactions?admin=%2Fcreation-confirm', {}, moderator)
  // the page is kept, and leaves the address
  await expect(page).toHaveURL(/\/transactions$/)
  const bar = page.getByTestId('admin-way-back')
  await expect(bar).toHaveText(text('adminWayBack'))
  await sameElementPicture(bar, info, 'admin-way-back')
  // kept for the tab
  await page.reload()
  await expect(bar).toBeVisible()
  await bar.click()
  await expect(page).toHaveURL(/\/admin\/authenticate\?(token=&)?redirect=%2Fcreation-confirm$/)
})

test('shows the way back to the admin interface to nobody but a moderator', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'transactions?admin=%2Fcreation-confirm')
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(page.getByTestId('admin-way-back')).toHaveCount(0)
})

test('takes no address of another site for a page of the admin interface', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'transactions?admin=%2F%2Fevil.example', {}, moderator)
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(page.getByTestId('admin-way-back')).toHaveCount(0)
})
