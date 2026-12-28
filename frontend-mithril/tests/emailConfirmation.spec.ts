// AI-GENERATED — not an architecture reference
// A new account with an address not yet confirmed: inside the 24 hours a strip where the page
// begins says until when, sends the mail again and leads to the address.
import type { Page } from '@playwright/test'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

// an hour after the account was made: the grace ends on the 28th at 9:00 UTC, 10:00 in Berlin
const NOW = new Date('2026-11-27T10:00:00Z')
const unconfirmed = bibi({ emailChecked: false, createdAt: '2026-11-27T09:00:00.000Z' })
const strip = (page: Page) => page.getByTestId('email-confirmation-strip')

test.beforeEach(({ page }) => page.clock.install({ time: NOW }))

test('says until when the account is open without the confirmation', async ({
  page,
  graphql,
}, info) => {
  // a page without the column beside it, which the overview carries in the old wallet only
  await enterWallet(page, graphql, 'gdt', {}, unconfirmed)
  await expect(strip(page)).toContainText(text('emailConfirmation.title'))
  await expect(strip(page)).toContainText('28.11.2026, 10:00')
  await sameElementPicture(strip(page), info, 'email-confirmation-strip')
})

test('sends the mail again, and says so', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', { resendConfirmationEmail: true }, unconfirmed)
  await strip(page).getByTestId('email-confirmation-strip-resend').click()
  await expect(strip(page).getByTestId('email-confirmation-strip-resent')).toHaveText(
    text('emailConfirmation.resent'),
  )
  expect(graphql.sentFor('resendConfirmationEmail')).toHaveLength(1)
})

test('says that the mail has only just gone, without the number of the server', async ({
  page,
  graphql,
}) => {
  await enterWallet(
    page,
    graphql,
    'overview',
    { resendConfirmationEmail: new Failure('Email already sent less than 10 minutes ago') },
    unconfirmed,
  )
  await strip(page).getByTestId('email-confirmation-strip-resend').click()
  await expect(page.locator('.gdd-toaster-body')).toHaveText(
    text('emailConfirmation.resendTooSoon'),
  )
  await expect(strip(page).getByTestId('email-confirmation-strip-resent')).toHaveCount(0)
})

test('leads to the address, and stands not on the settings', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', {}, unconfirmed)
  await strip(page).getByTestId('email-confirmation-strip-change-address').click()
  await expect(page).toHaveURL(/\/settings\/account$/)
  await settled(page)
  await expect(strip(page)).toHaveCount(0)
})

test('goes by itself as the 24 hours pass', async ({ page, graphql }) => {
  // five minutes before the end of the grace, within the ten of a session
  const almostOver = bibi({ emailChecked: false, createdAt: '2026-11-26T10:05:00.000Z' })
  await enterWallet(page, graphql, 'transactions', {}, almostOver)
  await expect(strip(page)).toBeVisible()
  await page.clock.runFor(6 * 60_000)
  await expect(strip(page)).toHaveCount(0)
})

test('stands nowhere for a confirmed address', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview')
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(strip(page)).toHaveCount(0)
})
