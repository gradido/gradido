// AI-GENERATED — not an architecture reference
// The end of a session: the member is asked 75 seconds before, and may extend it or sign out;
// where nobody answers, the wallet signs out by itself.
import type { Page } from '@playwright/test'
import { BIBI, tokenOf } from '../test/member'
import { expect, Failure, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

// the sign-in's token runs ten minutes from the moment it came
const window = (page: Page) => page.locator('#modalSessionTimeOut')

/** Signs in under a clock of its own, and holds it `before` seconds before the session's end. */
async function nearTheEnd(page: Page, graphql: Parameters<typeof enterWallet>[1], before = 70) {
  await page.clock.install()
  await enterWallet(page, graphql, 'overview')
  const { at } = JSON.parse((await page.evaluate(() => localStorage.getItem('auth-token'))) ?? '')
  await page.clock.pauseAt(at + (600 - before) * 1000)
  // the second's tick that looks
  await page.clock.runFor(1000)
}

test('asks before the session ends, counting down the seconds', async ({ page, graphql }, info) => {
  await nearTheEnd(page, graphql)
  await expect(window(page)).toBeVisible()
  await expect(window(page)).toContainText(text('session.warningText'))
  const seconds = Number(await window(page).locator('b').textContent())
  expect(seconds).toBeGreaterThan(60)
  await sameElementPicture(window(page).locator('.modal-content'), info, 'session-ends', [
    window(page).locator('b'),
  ])
  await page.clock.runFor(5000)
  await expect(window(page).locator('b')).toHaveText(String(seconds - 5))
  // a click beside it does not close it
  await page.mouse.click(5, 5)
  await expect(window(page)).toBeVisible()
})

test('asks nothing while more than 75 seconds are left', async ({ page, graphql }) => {
  await nearTheEnd(page, graphql, 80)
  await expect(window(page)).not.toBeVisible()
})

test('extends the session where the member asks for it', async ({ page, graphql }) => {
  await nearTheEnd(page, graphql)
  graphql.answer({ verifyLogin: bibi() })
  // another token: the same one again would keep the moment it first came
  graphql.renewToken(tokenOf(BIBI, { iat: 2, exp: 602 }))
  await window(page)
    .getByRole('button', { name: text('session.extend') })
    .click()
  // the window goes with a transition, which runs on the clock
  await page.clock.resume()
  await expect(window(page)).not.toBeVisible()
  expect(graphql.sentFor('verifyLogin').length).toBeGreaterThan(0)
  await page.clock.runFor(60_000)
  await expect(page).toHaveURL(/\/overview$/)
})

test('signs out where the session could not be extended, and says so', async ({
  page,
  graphql,
}) => {
  await nearTheEnd(page, graphql)
  graphql.answer({ verifyLogin: new Failure('401 Unauthorized'), logout: true })
  await window(page)
    .getByRole('button', { name: text('session.extend') })
    .click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('.gdd-toaster-body')).toHaveText(text('error.session-renewal-failed'))
})

test('signs out where the member asks for it', async ({ page, graphql }) => {
  await nearTheEnd(page, graphql)
  graphql.answer({ logout: true })
  await window(page)
    .getByRole('button', { name: text('navigation.logout') })
    .click()
  await expect(page).toHaveURL(/\/login$/)
  expect(graphql.sentFor('logout')).toHaveLength(1)
})

test('signs out by itself where nobody answers', async ({ page, graphql }) => {
  await nearTheEnd(page, graphql)
  graphql.answer({ logout: true })
  await page.clock.runFor(71_000)
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(() => localStorage.getItem('auth-token'))).toBeNull()
})
