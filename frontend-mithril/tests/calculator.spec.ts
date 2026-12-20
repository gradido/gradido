// AI-GENERATED — not an architecture reference
// The calculator: a sum typed in, what of it is paid and what is thanked in Gradido, and the way
// with that amount to the card of whoever pays.
import type { Page } from '@playwright/test'
import { BIBI } from '../test/member'
import { expect, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const PREFS = `calculator-prefs:${BIBI}`
const PARKED = `calculator-parked-amount:${BIBI}`

const part = (page: Page, name: string) => page.getByTestId(`calculator-${name}`)
const display = (page: Page) => part(page, 'display')

const key = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true })
/** Presses the keys of the pad one after the other: `12,5+3=`. */
const press = async (page: Page, keys: string) => {
  for (const label of keys) {
    await key(page, label).click()
  }
}
const field = (page: Page, label: string) => page.getByRole('dialog').getByLabel(text(label))

// as a till has set it up on this device, before the wallet starts
const setUp = (page: Page, prefs: Record<string, unknown>) =>
  page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [PREFS, JSON.stringify(prefs)],
  )

// the rate of the DankBar goes by the day
test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-11-27T10:00:00Z') }))

test('adds up, and splits the sum into what is paid and what is thanked', async ({
  page,
  graphql,
}, info) => {
  await setUp(page, { percent: 50, factor: 2.5 })
  await enterWallet(page, graphql, 'calculator')
  await sameElementPicture(page.locator('.calculator'), info, 'calculator')
  await press(page, '1234,5+3×4')
  await expect(display(page)).toHaveText('1.234,5 + 3 × 4')
  await expect(part(page, 'park')).toBeDisabled()
  await press(page, '=')
  await expect(display(page)).toHaveText('1.246,50')
  await expect(part(page, 'sub-fiat')).toContainText('€ 623,25')
  await expect(part(page, 'sub-gdd')).toContainText('GDD 249,30')
  await expect(part(page, 'sub')).toContainText(
    text('calculator.purchasing-power', { factor: 2.5, currency: '€' }),
  )
  await expect(part(page, 'sub')).toContainText('DankBar')
  await sameElementPicture(page.locator('.calculator'), info, 'calculator-sums')
  // the next customer: the sums of the one before go with the first digit
  await press(page, '7')
  await expect(display(page)).toHaveText('7')
  await expect(part(page, 'sub')).toBeEmpty()
  await expect(part(page, 'park')).toBeDisabled()
})

test('takes the last key back, an operator whole, and clears everything', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'calculator')
  await press(page, '05+')
  await expect(display(page)).toHaveText('5 +')
  await key(page, 'DEL').click()
  await expect(display(page)).toHaveText('5')
  await press(page, ',25')
  // the currency has no third decimal
  await press(page, '9')
  await expect(display(page)).toHaveText('5,25')
  await press(page, '=')
  await expect(part(page, 'sub-gdd')).toBeVisible()
  await key(page, 'AC').click()
  await expect(display(page)).toBeEmpty()
  await expect(part(page, 'sub')).toBeEmpty()
})

test('turns DankBar into Gradido at the rate of the day', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'calculator')
  await press(page, '100')
  await key(page, text('calculator.dankbar-to-gdd')).click()
  await expect(part(page, 'sub-dankbar')).toContainText(
    text('calculator.dankbar-equals', { dankBar: '100,00', gdd: '53,35' }),
  )
  await sameElementPicture(page.locator('.calculator'), info, 'calculator-dankbar')
  // nothing a card pays
  await expect(part(page, 'park')).toBeDisabled()
})

test('follows the dark mode', async ({ page, graphql }, info) => {
  await page.addInitScript(() => localStorage.setItem('gradido-theme-mode', 'dark'))
  await enterWallet(page, graphql, 'calculator')
  await press(page, '12=')
  await sameElementPicture(page.locator('.calculator'), info, 'calculator-dark')
})

test('copies a sum as a field of the wallet reads it, without grouping', async ({
  page,
  graphql,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await setUp(page, { percent: 50 })
  await enterWallet(page, graphql, 'calculator')
  await press(page, '2469=')
  await part(page, 'copy-gdd').click()
  await expect(page.getByText(text('calculator.copy.copied')).first()).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('1234,50')
  await part(page, 'copy-fiat').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('1234,50')
})

test.describe('the settings', () => {
  const ok = (page: Page) => page.getByRole('button', { name: text('form.ok'), exact: true })

  test('are kept on the device, each for its member', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'calculator')
    await part(page, 'settings-open').click()
    await field(page, 'calculator.settings.purchasing-power').fill('1,075')
    await field(page, 'calculator.settings.currency').fill('CHF')
    await page.getByLabel(text('calculator.settings.show-dankbar')).uncheck()
    await ok(page).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // the keys under a practised finger stay where they are
    await expect(key(page, text('calculator.dankbar-to-gdd'))).toHaveCount(0)
    await expect(page.locator('.calculator-keys > *')).toHaveCount(20)
    await key(page, '%').click()
    await field(page, 'calculator.share.label').fill('40')
    await ok(page).click()
    await expect(part(page, 'share')).toContainText('40')
    await page.reload()
    await press(page, '100=')
    await expect(part(page, 'sub-fiat')).toContainText('CHF 60,00')
    await expect(part(page, 'sub-gdd')).toContainText('GDD 37,21')
  })

  test('count for the sum that stands there', async ({ page, graphql }, info) => {
    test.skip(
      info.project.name.startsWith('old'),
      'there the two sums stay as they were until "=" is pressed once more',
    )
    await enterWallet(page, graphql, 'calculator')
    await press(page, '30=')
    await part(page, 'share').click()
    await field(page, 'calculator.share.label').fill('40')
    await ok(page).click()
    await expect(part(page, 'sub-fiat')).toContainText('18,00')
    await expect(part(page, 'sub-gdd')).toContainText('12,00')
  })

  test('take what is usable, also where the window is closed another way', async ({
    page,
    graphql,
  }) => {
    await setUp(page, { percent: 30, factor: 2, currency: 'CHF' })
    await enterWallet(page, graphql, 'calculator')
    await part(page, 'settings-open').click()
    await field(page, 'calculator.settings.purchasing-power').fill('0')
    await field(page, 'calculator.settings.currency').fill(' ')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // "nothing typed" is not zero
    await part(page, 'share').click()
    await field(page, 'calculator.share.label').fill('')
    await ok(page).click()
    await expect(part(page, 'share')).toContainText('30')
    await part(page, 'share').click()
    await field(page, 'calculator.share.label').fill('250')
    await ok(page).click()
    await expect(part(page, 'share')).toContainText('100')
    const kept = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? ''), PREFS)
    expect(kept).toMatchObject({ percent: 100, factor: 1, currency: '€' })
  })

  test('a share stays within 0 and 100 while it is typed', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old field keeps showing what was typed')
    await enterWallet(page, graphql, 'calculator')
    await part(page, 'share').click()
    const share = field(page, 'calculator.share.label')
    await share.fill('')
    await share.pressSequentially('25')
    await expect(share).toHaveValue('25')
    await share.press('0')
    await expect(share).toHaveValue('100')
    // a second time from 100: the value drawn before is the same
    await share.press('0')
    await expect(share).toHaveValue('100')
    await share.fill('')
    await share.press('-')
    await expect(share).toHaveValue('')
    await share.press('5')
    await expect(share).toHaveValue('5')
    await ok(page).click()
    await expect(part(page, 'share')).toHaveText('Gradido % 5')
  })
})

test.describe('with a thank-you card', () => {
  const park = async (page: Page) => {
    await part(page, 'park').click()
    // the address changes before the page does: gone back too early, the calculator never left
    await expect(page.locator('.scanner')).toBeVisible()
  }
  const enter = async (page: Page, graphql: Parameters<typeof enterWallet>[1]) => {
    await setUp(page, { percent: 50 })
    await enterWallet(page, graphql, 'calculator')
    await press(page, '30=')
    await park(page)
  }

  test('keeps the amount and leads to the scanner, and the whole sum is there on the way back', async ({
    page,
    graphql,
  }, info) => {
    await enter(page, graphql)
    const kept = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? ''), PARKED)
    expect(kept).toMatchObject({ amount: 15, fiat: 15, currency: '€' })
    await page.goBack()
    await expect(display(page)).toHaveText('30,00')
    await expect(part(page, 'sub-fiat')).toContainText('15,00')
    await expect(part(page, 'parked')).toContainText(
      text('calculator.card.parked', { amount: '15,00' }),
    )
    await sameElementPicture(page.locator('.calculator'), info, 'calculator-parked')
    // a wrong card: once more to the camera, and the sum is there again
    await part(page, 'scan').click()
    await expect(page).toHaveURL(/\/scan$/)
    await page.goBack()
    await expect(display(page)).toHaveText('30,00')
    await part(page, 'park-undo').click()
    await expect(part(page, 'park')).toBeEnabled()
    await expect(display(page)).toHaveText('30,00')
    expect(await page.evaluate((key) => localStorage.getItem(key), PARKED)).toBeNull()
  })

  test('starts anew once the payment took the amount, here or in another tab', async ({
    page,
    graphql,
    context,
  }) => {
    await enter(page, graphql)
    await page.evaluate((key) => localStorage.removeItem(key), PARKED)
    await page.goBack()
    await expect(part(page, 'park')).toBeVisible()
    await expect(display(page)).toBeEmpty()

    await press(page, '30=')
    await park(page)
    await page.goBack()
    await expect(part(page, 'parked')).toBeVisible()
    // the camera of the phone opens the card's page in a tab of its own
    const other = await context.newPage()
    await other.route('**/*', (route) => route.fulfill({ body: '' }))
    await other.goto(page.url())
    await other.evaluate((key) => localStorage.removeItem(key), PARKED)
    await expect(display(page)).toBeEmpty()
    await expect(part(page, 'parked')).toHaveCount(0)
  })

  test('says so where the device keeps nothing', async ({ page, graphql }) => {
    await setUp(page, { percent: 50 })
    await enterWallet(page, graphql, 'calculator')
    await press(page, '30=')
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await part(page, 'park').click()
    await expect(part(page, 'park-failed')).toHaveText(text('calculator.card.park-failed'))
    await expect(page).toHaveURL(/\/calculator$/)
  })
})

test.describe('the way back on a phone', () => {
  test.beforeEach(({ page }, info) => {
    test.skip(!info.project.name.endsWith('-phone'), 'the desk has its menu beside the page')
    return page.waitForLoadState()
  })

  test('leads to the page it was opened from', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'support/write')
    await page.getByTestId('navbar-calculator').click()
    await expect(page).toHaveURL(/\/calculator$/)
    await key(page, text('back')).click()
    await expect(page).toHaveURL(/\/support\/write$/)
  })

  test('leads to the overview where there is none', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'support/write')
    await page.goto('calculator')
    await key(page, text('back')).click()
    await expect(page).toHaveURL(/\/overview$/)
  })
})
