// AI-GENERATED — not an architecture reference
// The columns beside the page: the settings' menu in the main menu's place, and the column
// that explains creating, the support and matching. The pages themselves come with later steps.
import { expect, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const settingsColumn = '.row.d-flex > .col-3 #component-sidebar'
const deskColumn = '.row.d-flex > .col-3 .right-side'
const phoneColumn = '.row.px-lg-3 > .d-lg-none .right-side'

// what the lists of the tabs ask, beyond the frame
const LISTS = {
  listContributions: { contributionCount: 0, contributionList: [] },
  myContributionCreationGroups: [],
}

test('puts the menu of the settings in the place of the main one, the section open lit', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the main menu in its drawer')
  await enterWallet(page, graphql, 'settings')
  // `/settings` shows the first section
  await sameElementPicture(page.locator(settingsColumn), info, 'settings-menu')
  await page.goto('settings/visibility')
  await expect(page.getByTestId('settings-menu-visibility')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('settings-state-visibility')).toHaveText(
    text('settings.menu.state.off'),
  )
  await sameElementPicture(page.locator(settingsColumn), info, 'settings-menu-visibility')
  await page.getByTestId('settings-back-to-account').click()
  await expect(page).toHaveURL(/\/overview$/)
})

test('signs out from the menu of the settings too', async ({ page, graphql }, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the phone has the main menu in its drawer')
  graphql.answer({ logout: true })
  await enterWallet(page, graphql, 'settings')
  await page.locator(settingsColumn).getByTestId('logout-menu').click()
  await expect(page).toHaveURL(/\/login$/)
  expect(graphql.sentFor('logout')).toHaveLength(1)
})

test('explains beside the page what its tab is for', async ({ page, graphql }, info) => {
  test.skip(info.project.name.endsWith('-phone'), 'the column stands beside the page on the desk')
  // five pages loaded and pictured: on the old wallet's dev server, under a full runner, longer
  // than one test's time
  test.slow()
  await enterWallet(page, graphql, 'overview', LISTS)
  for (const tab of [
    'contributions/contribute',
    'contributions/own-contributions',
    'support/write',
    'matching/entries',
    'matching/about',
  ]) {
    await page.goto(tab)
    await sameElementPicture(page.locator(deskColumn), info, `column-${tab.replace('/', '-')}`)
  }
  // nothing beside the pages that do not ask for it
  await page.goto('gdt')
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(page.locator('.right-side')).toHaveCount(0)
})

test('puts on a phone the column of creating and matching above the page, not the support', async ({
  page,
  graphql,
}, info) => {
  test.skip(!info.project.name.endsWith('-phone'), 'the phone carries it above the page')
  await enterWallet(page, graphql, 'contributions/contribute')
  await expect(page.locator(phoneColumn)).toHaveCount(1)
  await page.goto('matching/entries')
  await expect(page.locator(phoneColumn)).toHaveCount(1)
  await page.goto('support/write')
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(page.locator('.right-side')).toHaveCount(0)
})
