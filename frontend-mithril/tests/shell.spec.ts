// AI-GENERATED — not an architecture reference
// The frame of the pages for members: menu, heading, footer and the way out. The pages inside
// it come with later steps, so the pictures are of the frame's parts.
import type { Page } from '@playwright/test'
import { expect, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const menu = '#component-sidebar.main-sidebar'

/**
 * The pages inside the frame are not the same in both wallets until their steps: the row of
 * menu and page gets one height, so that what stands below it, or reaches down to the page's
 * end, is drawn at the same place -- to the fraction of a pixel its letters are drawn at.
 */
const pageOfOneHeight = (page: Page) =>
  page.locator('.main-page .row.d-flex').evaluate((row: HTMLElement) => {
    row.style.height = '1200px'
    row.style.overflow = 'hidden'
  })

test('lights in the menu the page open, also one under it', async ({ page, graphql }, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the menu in its drawer')
  await enterWallet(page, graphql, 'overview')
  await sameElementPicture(page.locator(menu), info, 'menu-overview')
  for (const [address, lit] of [
    ['contributions/contribute', 'creation-menu'],
    ['support/write', 'support-menu'],
  ]) {
    await page.goto(address)
    await expect(page.locator(menu).getByTestId(lit).locator('a')).toHaveClass(/active-route/)
  }
  // the GDT list is the transactions' other half
  await page.goto('gdt')
  await sameElementPicture(page.locator(menu), info, 'menu-gdt')
})

test('leads from the menu to the page', async ({ page, graphql }, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the menu in its drawer')
  await enterWallet(page, graphql, 'overview')
  await page.locator(menu).getByText(text('navigation.transactions')).click()
  await expect(page).toHaveURL(/\/transactions$/)
  await expect(page.getByTestId('page-title')).toHaveText(text('pageTitle.transactions'))
})

test('heads a page with its title, and leaves it out where the page needs the room', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview')
  await expect(page.getByTestId('page-title')).toHaveText(
    text('pageTitle.overview', { name: 'Bibi' }),
  )
  await page.goto('calculator')
  await expect(page.locator('.page-breadcrumb')).toHaveClass(/is-untitled/)
  await expect(page.getByTestId('page-title')).toHaveCount(0)
})

test('ends every page with the community and the version', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'overview')
  // the version names the commit it was built of, which the two builds need not share
  await expect(page.locator('footer.footer')).toContainText(text('footer.imprint'))
  await pageOfOneHeight(page)
  await sameElementPicture(page.locator('footer.footer .nav-footer'), info, 'footer-links')
})

test('signs out from the menu, at the server and on the device', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the menu in its drawer')
  graphql.answer({ logout: true })
  await enterWallet(page, graphql, 'overview')
  // the frame is drawn once more before the sign-in page loads, with nobody signed in
  const thrown: string[] = []
  page.on('pageerror', (error) => thrown.push(error.message))
  await page.locator(menu).getByTestId('logout-menu').locator('a').click()
  await expect(page).toHaveURL(/\/login$/)
  expect(thrown).toEqual([])
  expect(graphql.sentFor('logout')).toHaveLength(1)
  expect(await page.evaluate(() => localStorage.getItem('auth-token'))).toBeNull()
})

test('names the member and the community in the navbar', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'overview')
  const navbar = page.locator('.main-navbar')
  await expect(navbar.getByTestId('navbar-item-username')).toContainText('Bibi Bloxberg')
  // the bar itself: on a phone it is fixed, and its frame in the page has no height; the host
  // is the port of the wallet the spec runs against
  await sameElementPicture(navbar.locator('.navbar-element'), info, 'navbar', [
    page.getByTestId('gradido-address-host'),
  ])
  await navbar.getByTestId('navbar-item-username').click()
  await expect(page).toHaveURL(/\/settings$/)
})

test('opens the menu of a phone in a drawer, and shuts it again', async ({
  page,
  graphql,
}, info) => {
  test.skip(!info.project.name.endsWith('-phone'), 'the desk has its menu beside the page')
  await enterWallet(page, graphql, 'overview')
  const opener = page.getByTestId('navbar-menu-opener')
  const drawer = page.locator('#sidebar-mobile')
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await expect(drawer).toBeHidden()
  await pageOfOneHeight(page)

  await opener.click()
  await expect(opener).toHaveAttribute('aria-expanded', 'true')
  await expect(drawer).toBeVisible()
  await sameElementPicture(drawer.locator('.mobile-sidebar-wrapper'), info, 'drawer')
  // a page long enough to scroll, in both wallets
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px'
  })
  // the page behind it stays where it is
  const wheeled = page.evaluate(
    () =>
      new Promise<void>((resolve) => addEventListener('wheel', () => resolve(), { once: true })),
  )
  await page.mouse.wheel(0, 400)
  await wheeled
  await settled(page)
  expect(await page.evaluate(() => scrollY)).toBe(0)

  await page.getByTestId('mobile-sidebar-overlay').click({ position: { x: 100, y: 300 } })
  await expect(drawer).toBeHidden()
  await expect(opener).toHaveAttribute('aria-expanded', 'false')

  // a link of the menu leads on and shuts it
  await opener.click()
  await drawer.getByText(text('navigation.transactions')).click()
  await expect(page).toHaveURL(/\/transactions$/)
  await expect(drawer).toBeHidden()
  // the entry of the page open changes no route, and shuts it all the same
  await opener.click()
  await drawer.getByText(text('navigation.transactions')).click()
  await expect(drawer).toBeHidden()
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px'
  })
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
})

test('does not open the drawer again on coming back to the page it was open on', async ({
  page,
  graphql,
}, info) => {
  test.skip(!info.project.name.endsWith('-phone'), 'the desk has its menu beside the page')
  await enterWallet(page, graphql, 'overview')
  const opener = page.getByTestId('navbar-menu-opener')
  const drawer = page.locator('#sidebar-mobile')
  await opener.click()
  await drawer.getByText(text('navigation.transactions')).click()
  await expect(page).toHaveURL(/\/transactions$/)
  // open on the transactions, and left by the browser's way back, not by the drawer
  await opener.click()
  await expect(drawer).toBeVisible()
  // the title tells the page is drawn: the address changes before Mithril draws it
  await page.goBack()
  await expect(page.getByTestId('page-title')).toHaveText(
    text('pageTitle.overview', { name: 'Bibi' }),
  )
  await expect(drawer).toBeHidden()
  await page.goForward()
  await expect(page.getByTestId('page-title')).toHaveText(text('pageTitle.transactions'))
  await expect(drawer).toBeHidden()
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
})

test('shuts the drawer where the window grows to the width of a desk', async ({
  page,
  graphql,
}, info) => {
  test.skip(!info.project.name.endsWith('-phone'), 'the desk has its menu beside the page')
  test.skip(info.project.name.startsWith('old'), 'the old wallet keeps it open, over the page')
  await enterWallet(page, graphql, 'overview')
  const drawer = page.locator('#sidebar-mobile')
  await page.getByTestId('navbar-menu-opener').click()
  await expect(drawer).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(drawer).toBeHidden()
  // and lets the page go again
  expect(await page.evaluate(() => document.body.style.position)).toBe('')
})

test('leads the support, the information and the outer settings to their page', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'support')
  await expect(page).toHaveURL(/\/support\/write$/)
  await page.goto('information')
  await expect(page).toHaveURL(/\/support\/information$/)
  // the news link to it, in a community with and without its circles
  await page.goto('settings/extern')
  await expect(page).toHaveURL(/\/settings(\/communities)?$/)
})
