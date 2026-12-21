// AI-GENERATED — not an architecture reference
// The settings around the account and the two cards: the list a phone opens them with, the
// appearance, the switches, and the function tests of an admin. The account itself:
// settingsAccount.spec.ts; the cards: settingsCards.spec.ts.
import type { Page } from '@playwright/test'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet, WALLET } from './fixtures/wallet'

// the old wallet keeps the list of the phone hidden on the desk
const card = (page: Page) => page.locator('.main-content .card.appBoxShadow:visible')
const toggle = (page: Page) => card(page).locator('input[type="checkbox"]')
const isPhone = (project: string) => project.endsWith('-phone')

test.describe('the list', () => {
  test('is the page on a phone, and the account beside its menu on the desk', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'settings')
    if (isPhone(info.project.name)) {
      await expect(card(page).getByTestId('settings-menu-account')).toBeVisible()
      await sameElementPicture(card(page), info, 'settings-list')
      await card(page).getByTestId('settings-menu-visibility').click()
      await expect(page).toHaveURL(/\/settings\/visibility$/)
      await card(page).getByTestId('back-to-settings').click()
      await expect(page).toHaveURL(/\/settings$/)
      await card(page).getByTestId('settings-back-to-account').click()
      await expect(page).toHaveURL(/\/overview$/)
    } else {
      await expect(card(page).locator('.h2')).toHaveText(text('settings.menu.account'))
      await expect(card(page).getByTestId('back-to-settings')).toBeHidden()
      await expect(card(page).getByTestId('settings-menu-account')).toHaveCount(0)
    }
  })
})

test.describe('the appearance', () => {
  test('changes light and dark at once, and keeps it on this device', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'settings/appearance')
    await sameElementPicture(card(page), info, 'settings-appearance')
    await expect(page.getByLabel(text('settings.theme.system'))).toBeChecked()
    await page.getByLabel(text('settings.theme.dark')).check()
    await expect(page.locator('body')).toHaveClass(/dark-mode/)
    await page.reload()
    await expect(page.getByLabel(text('settings.theme.dark'))).toBeChecked()
    await expect(page.locator('body')).toHaveClass(/dark-mode/)
    await page.getByLabel(text('settings.theme.light')).check()
    await expect(page.locator('body')).not.toHaveClass(/dark-mode/)
  })

  test('opens the languages past the end of its card', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'settings/appearance')
    await card(page).locator('.ls-trigger').click()
    await expect(page.locator('.ls-menu')).toBeVisible()
    await expect(card(page)).toHaveCSS('overflow', 'visible')
  })

  test.describe('on an iPhone', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    test('says how the wallet comes onto the home screen, also where the hint was closed', async ({
      page,
      graphql,
    }, info) => {
      await page.addInitScript(() =>
        localStorage.setItem('gradido-home-screen-hint-closed', 'closed'),
      )
      await enterWallet(page, graphql, 'settings/appearance')
      const way = page.getByTestId('settings-home-screen')
      await expect(way).toContainText(text('homeScreen.share'))
      await expect(way.locator('.btn-close')).toHaveCount(0)
      await sameElementPicture(way, info, 'settings-home-screen')
    })
  })

  test('says nothing of the home screen where the device cannot take the wallet', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'settings/appearance')
    await expect(page.getByTestId('settings-home-screen')).toHaveCount(0)
  })
})

test.describe('the switches', () => {
  test('show and hide the picture', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, 'settings/visibility', { updateUserInfos: true })
    await expect(toggle(page)).not.toBeChecked()
    await sameElementPicture(card(page), info, 'settings-visibility')
    await toggle(page).click()
    await expect(page.getByText(text('settings.avatar.enabled'))).toBeVisible()
    await expect(toggle(page)).toBeChecked()
    await settled(page)
    await toggle(page).click()
    await expect(page.getByText(text('settings.avatar.disabled'))).toBeVisible()
    await expect(toggle(page)).not.toBeChecked()
    expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
      { avatarVisibleToMembers: true },
      { avatarVisibleToMembers: false },
    ])
  })

  test('are locked while they save, and say so', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old switch can be clicked while it saves')
    let answer: ((value: unknown) => void) | undefined
    await enterWallet(page, graphql, 'settings/visibility', {
      updateUserInfos: () => new Promise((resolve) => (answer = resolve)),
    })
    await toggle(page).click()
    await expect(toggle(page)).toBeChecked()
    await expect(toggle(page)).toBeDisabled()
    await expect(toggle(page)).toHaveAttribute('aria-busy', 'true')
    await expect.poll(() => answer !== undefined).toBe(true)
    answer?.(true)
    await expect(toggle(page)).toBeEnabled()
    await expect(toggle(page)).not.toHaveAttribute('aria-busy')
    await expect(toggle(page)).toBeChecked()
  })

  test('stand where the server has them after a failure', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old switch stays where it was clicked')
    await enterWallet(page, graphql, 'settings/visibility', {
      updateUserInfos: new Failure('kaputt'),
    })
    await toggle(page).click()
    await expect(page.getByText('kaputt')).toBeVisible()
    await expect(toggle(page)).not.toBeChecked()
  })

  test('order the information mails, and the transfers in the chat', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'settings/notifications', {
      subscribeNewsletter: true,
      unsubscribeNewsletter: true,
      updateUserInfos: true,
    })
    const mails = toggle(page).first()
    const transfers = page.getByTestId('settings-transfers-in-chat')
    await expect(mails).not.toBeChecked()
    await expect(card(page)).toContainText(text('settings.newsletter.newsletterFalse'))
    // never chosen is on
    await expect(transfers.locator('input')).toBeChecked()
    await sameElementPicture(card(page), info, 'settings-notifications')

    await mails.click()
    await expect(card(page)).toContainText(text('settings.newsletter.newsletterTrue'))
    await expect(mails).toBeChecked()
    expect(graphql.sentFor('subscribeNewsletter')).toHaveLength(1)
    await settled(page)
    await mails.click()
    await expect(card(page)).toContainText(text('settings.newsletter.newsletterFalse'))
    expect(graphql.sentFor('unsubscribeNewsletter')).toHaveLength(1)

    await transfers.locator('input').click()
    await expect(page.getByTestId('settings-transfers-in-chat')).toContainText(
      text('settings.transfersInChat.off'),
    )
    expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
      { transfersInChat: false },
    ])
  })

  test('leave the information mails as they were after a failure', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'settings/notifications', {
      subscribeNewsletter: new Failure('kaputt'),
      // the old wallet sends the switch's way back
      unsubscribeNewsletter: true,
    })
    await toggle(page).first().click()
    await expect(page.getByText('kaputt').first()).toBeVisible()
    await expect(toggle(page).first()).not.toBeChecked()
  })

  test('join the circles, which the switch does not leave again', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'settings/communities', { updateUserInfos: true })
    await sameElementPicture(card(page), info, 'settings-communities')
    await toggle(page).click()
    await expect(page.getByText(text('settings.humhub.enabled'))).toBeVisible()
    await expect(toggle(page)).toBeChecked()
    await expect(toggle(page)).toBeDisabled()
    await toggle(page).locator('xpath=..').click({ force: true })
    await expect(page.getByText(text('settings.humhub.delete-disabled'))).toBeVisible()
    expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
      { humhubAllowed: true },
    ])
  })
})

test.describe('the function tests', () => {
  const status = (more = {}) => ({
    firstCreationStatus: {
      ...WALLET.firstCreationStatus,
      functionTestsEnabled: true,
      testRunsLeft: 7,
      isFirstCreationSigner: false,
      ...more,
    },
  })
  const admin = bibi({ role: 'ADMIN' })

  test('start the first creation with and without a booking', async ({ page, graphql }, info) => {
    await enterWallet(
      page,
      graphql,
      'settings/function-tests',
      { ...status(), startFirstCreationTest: true },
      admin,
    )
    await expect(page.getByTestId('function-tests-runs-left')).toHaveText(
      text('settings.functionTests.firstCreation.runsLeft', { left: 7, total: 10 }),
    )
    await sameElementPicture(card(page), info, 'settings-function-tests')
    await page.getByTestId('function-tests-with-booking').click()
    await expect(page.getByTestId('function-tests-started')).toBeVisible()
    await settled(page)
    graphql.answer({ startFirstCreationTest: new Failure('kaputt') })
    await page.getByTestId('function-tests-without-booking').click()
    await expect(page.getByTestId('function-tests-failed')).toBeVisible()
    await expect(page.getByTestId('function-tests-started')).toHaveCount(0)
    expect(graphql.sentFor('startFirstCreationTest').map(({ variables }) => variables)).toEqual([
      { withBooking: true },
      { withBooking: false },
    ])
  })

  test('cannot be started by the signer, nor once the month is used up', async ({
    page,
    graphql,
  }) => {
    await enterWallet(
      page,
      graphql,
      'settings/function-tests',
      status({ isFirstCreationSigner: true }),
      admin,
    )
    await expect(page.getByTestId('function-tests-signer-hint')).toBeVisible()
    await expect(page.getByTestId('function-tests-with-booking')).toBeDisabled()
    graphql.answer(status({ testRunsLeft: 0 }))
    await page.reload()
    await expect(page.getByTestId('function-tests-runs-left')).toHaveText(
      text('settings.functionTests.firstCreation.noRunsLeft', { total: 10 }),
    )
    await expect(page.getByTestId('function-tests-without-booking')).toBeDisabled()
  })

  test('lead back to the settings whoever they are not for', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'settings/function-tests', status())
    await expect(page).toHaveURL(/\/settings$/)
  })

  test('lead an admin back where the server does not offer them', async ({ page, graphql }) => {
    await enterWallet(
      page,
      graphql,
      'settings/function-tests',
      status({ functionTestsEnabled: false }),
      admin,
    )
    await expect(page).toHaveURL(/\/settings$/)
  })
})
