// AI-GENERATED — not an architecture reference
// The member's own thank-you card on the screen, and the page a scanned card opens at the till:
// the amount, the payer's PIN, the thanks.
import type { Page } from '@playwright/test'
import { BIBI, tokenOf } from '../test/member'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const SETTINGS = {
  __typename: 'ThankYouCardSettings',
  maxPerPayment: '50',
  maxPerDay: '100',
  updatedAt: '2026-11-01T10:00:00.000Z',
}
const CARD = {
  __typename: 'ThankYouCard',
  id: 7,
  code: 'c0ffee00c0ffee00c0ffee00',
  label: 'Geldbeutel',
  blockedAt: null,
  createdAt: '2026-11-01T10:00:00.000Z',
}
const BLOCKED = {
  ...CARD,
  id: 3,
  code: 'dead00dead00dead00dead00',
  label: 'Alte Karte',
  blockedAt: '2026-10-05T10:00:00.000Z',
}

const SCANNED = 'beef00beef00beef00beef00'
const TARGET = { status: 'SUCCESS', cardLabel: 'Monas Karte' }
const PAYMENT = { id: 41, amount: '12.5', memo: 'Brot', validUntil: '2030-01-01T10:00:00.000Z' }

const byTest = (page: Page, id: string) => page.getByTestId(id)
const amountField = (page: Page) => page.getByLabel(text('form.amount'), { exact: true })
const memoField = (page: Page) => page.getByLabel(text('form.message'), { exact: true })

test.describe('my thank-you card', () => {
  test('shows the active card as the paper shows it: label, code, community', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'my-thank-you-card', {
      thankYouCardSettings: SETTINGS,
      thankYouCards: [BLOCKED, CARD],
    })
    await expect(byTest(page, 'my-thank-you-card-label')).toHaveText('Geldbeutel')
    await expect(byTest(page, 'my-thank-you-card-community')).toHaveText('Gradido Entwicklung')
    await expect(page.getByText(text('my-codes.thank-you-card.hint'))).toBeVisible()
    const code = byTest(page, 'own-code-picture')
    await expect(code).toHaveAttribute('alt', text('pageTitle.my-thank-you-card'))
    await sameElementPicture(page.locator('.own-code-view'), info, 'my-thank-you-card', [
      code,
      page.getByRole('button', { name: text('back'), exact: true }),
    ])
  })

  test('leads to the settings where there is no card, or the function is off', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'my-thank-you-card', {
      thankYouCardSettings: SETTINGS,
      thankYouCards: [BLOCKED],
    })
    await expect(page.getByText(text('my-codes.thank-you-card.no-card'))).toBeVisible()
    // no code where there is no card
    await expect(byTest(page, 'own-code-picture')).toHaveCount(0)

    graphql.answer({ thankYouCardSettings: null, thankYouCards: [] })
    await page.reload()
    await expect(page.getByText(text('my-codes.thank-you-card.not-set-up'))).toBeVisible()
    await page.getByText(text('my-codes.thank-you-card.to-settings')).click()
    await expect(page).toHaveURL(/\/settings\/thank-you-card$/)
  })

  test('asks again where the card could not be loaded', async ({ page, graphql }, info) => {
    await page.clock.install()
    await enterWallet(page, graphql, 'my-thank-you-card', {
      thankYouCardSettings: new Failure('database on fire'),
      thankYouCards: new Failure('database on fire'),
    })
    const old = info.project.name.startsWith('old')
    await expect(
      page.getByText(old ? text('my-codes.thank-you-card.failed') : text('wait.failed')),
    ).toBeVisible()
    await expect(page.getByText(text('my-codes.thank-you-card.not-set-up'))).toHaveCount(0)

    graphql.answer({ thankYouCardSettings: SETTINGS, thankYouCards: [CARD] })
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await page
      .getByRole('button', {
        name: old ? text('my-codes.thank-you-card.retry') : text('wait.retry'),
      })
      .click()
    await expect(byTest(page, 'my-thank-you-card-label')).toHaveText('Geldbeutel')
  })
  // the long-lived sign-in does not reach the cards: the password first, as before the settings
  test('asks for the password after the long-lived sign-in', async ({ page, graphql }) => {
    await page.clock.install()
    const asks = page.locator('#modalPasswordConfirmation')
    await enterWallet(page, graphql, 'overview', {}, bibi({ liteToken: 'lite_bibi' }))
    await page.evaluate(
      (lite) => localStorage.setItem('gradido-lite-token', lite),
      JSON.stringify({ token: 'lite_bibi', member: BIBI }),
    )
    await page.clock.fastForward('11:00')
    await settled(page)
    let refused = false
    graphql.answer({
      thankYouCardSettings: SETTINGS,
      thankYouCards: () => {
        if (refused) {
          return [CARD]
        }
        refused = true
        return new Failure('403.14 - Password confirmation required')
      },
    })
    await page.goto('my-thank-you-card')
    await expect(asks).toBeVisible()
    graphql.answer({ login: bibi() })
    graphql.renewToken(tokenOf(BIBI, { iat: 2, exp: 602 }))
    await asks.locator('input[type="password"]').fill('Aa12345_')
    await asks.locator('button[type="submit"]').click()
    await expect(byTest(page, 'my-thank-you-card-label')).toHaveText('Geldbeutel')
  })
})

function parked(amount: number, more: Record<string, unknown> = {}) {
  return [`calculator-parked-amount:${BIBI}`, JSON.stringify({ amount, at: Date.now(), ...more })]
}

async function park(page: Page, entry: string[]) {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), entry)
}

async function typePin(page: Page, pin: string) {
  await byTest(page, 'thank-you-card-pin').pressSequentially(pin)
}

test.describe('a scanned thank-you card', () => {
  test('says so where the card cannot be used, and leads back', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: { status: 'CARD_BLOCKED', cardLabel: null },
    })
    await expect(page.getByText(text('thank-you-card.status.CARD_BLOCKED'))).toBeVisible()
    await expect(amountField(page)).toHaveCount(0)
    await byTest(page, 'thank-you-card-back-account').click()
    await expect(page).toHaveURL(/\/overview$/)
    expect(graphql.sentFor('thankYouCardPaymentTarget')[0].variables).toEqual({ code: SCANNED })
  })

  test('asks again where the card could not be asked for', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet calls the card unknown')
    await page.clock.install()
    let failed = false
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: () => {
        if (failed) {
          return TARGET
        }
        failed = true
        return new Failure('down')
      },
    })
    const again = page.getByRole('button', { name: text('wait.retry') })
    await expect(again).toBeVisible()
    await expect(page.getByText(text('thank-you-card.status.CARD_UNKNOWN'))).toHaveCount(0)
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await again.click()
    await expect(byTest(page, 'thank-you-card-label')).toHaveText('Monas Karte')
  })

  test('opens another card as a payment of its own, also without a reload', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet asks for every card anew')
    const OTHER = 'cafe00cafe00cafe00cafe00'
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: ({ code }: { code: string }) =>
        code === SCANNED ? { status: 'CARD_BLOCKED', cardLabel: null } : TARGET,
    })
    await expect(page.getByText(text('thank-you-card.status.CARD_BLOCKED'))).toBeVisible()

    await page.evaluate((code) => {
      history.pushState(null, '', code)
      dispatchEvent(new PopStateEvent('popstate'))
    }, OTHER)
    await expect(byTest(page, 'thank-you-card-label')).toHaveText('Monas Karte')
    await expect(page.getByText(text('thank-you-card.status.CARD_BLOCKED'))).toHaveCount(0)
  })

  test('leads back to the calculator where an amount is parked', async ({ page, graphql }) => {
    await park(page, parked(12.5))
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: { status: 'OWN_CARD', cardLabel: null },
    })
    await expect(page.getByText(text('thank-you-card.status.OWN_CARD'))).toBeVisible()
    await byTest(page, 'thank-you-card-back-calculator').click()
    await expect(page).toHaveURL(/\/calculator$/)
  })

  test('takes the amount, the payer types the PIN, and both read the thanks', async ({
    page,
    graphql,
  }, info) => {
    await park(page, parked(12.5, { fiat: 7.5, currency: '€' }))
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: TARGET,
      createThankYouCardPayment: PAYMENT,
      confirmThankYouCardPayment: {
        status: 'SUCCESS',
        attemptsLeft: null,
        payerName: 'mona',
        amount: '12.5',
      },
    })
    await expect(byTest(page, 'thank-you-card-label')).toHaveText('Monas Karte')
    await expect(amountField(page)).toHaveValue('12,50')
    await expect(byTest(page, 'thank-you-card-from-calculator')).toHaveText(
      text('calculator.card.from-calculator'),
    )
    await expect(page.getByLabel(text('thank-you-card.receive.remember-memo'))).toBeChecked()
    await sameElementPicture(
      page.locator('.thank-you-card-payment'),
      info,
      'thank-you-card-amount',
      [
        // green with a tick in the Mithril wallet, as every field that fits
        amountField(page),
      ],
    )

    await memoField(page).fill('Brot')
    await byTest(page, 'thank-you-card-next').click()
    await expect(page.getByText(text('thank-you-card.receive.pin-title'))).toBeVisible()
    expect(graphql.sentFor('createThankYouCardPayment')[0].variables).toEqual({
      code: SCANNED,
      amount: '12.5',
      memo: 'Brot',
    })
    const pin = byTest(page, 'thank-you-card-pin')
    await expect(pin).toHaveClass(/pin-masked/)
    await expect(page.getByTestId('thank-you-card-pin-eye')).toHaveCount(0)

    // digits only, and sent at the sixth
    await typePin(page, '12a34')
    await expect(pin).toHaveValue('1234')
    expect(graphql.sentFor('confirmThankYouCardPayment')).toHaveLength(0)
    await typePin(page, '56')

    await expect(page.getByText(text('thank-you-card.receive.thanks'))).toBeVisible()
    expect(graphql.sentFor('confirmThankYouCardPayment')[0].variables).toEqual({
      paymentId: 41,
      pin: '123456',
    })
    await expect(byTest(page, 'thank-you-card-paid-amount')).toHaveText('12,50 GDD')
    await expect(byTest(page, 'thank-you-card-paid-parties')).toHaveText(
      text('thank-you-card.receive.sent-from-to', { from: 'mona', to: 'bibi' }),
    )
    await expect(byTest(page, 'thank-you-card-paid-rest')).toHaveText('7,50 €')
    await sameElementPicture(page.locator('.thank-you-card-payment'), info, 'thank-you-card-done')
    // the parked amount is used up
    expect(await page.evaluate((key) => localStorage.getItem(key), parked(0)[0])).toBeNull()

    await byTest(page, 'thank-you-card-again').click()
    await expect(page).toHaveURL(/\/calculator$/)
  })

  test('remembers the memo for the next payment, unless told not to', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: TARGET,
      createThankYouCardPayment: PAYMENT,
    })
    await amountField(page).fill('5')
    await memoField(page).fill('Kaffee')
    await byTest(page, 'thank-you-card-next').click()
    await expect(byTest(page, 'thank-you-card-pin')).toBeVisible()

    await page.reload()
    await expect(memoField(page)).toHaveValue('Kaffee')
    await amountField(page).fill('5')
    await page.getByLabel(text('thank-you-card.receive.remember-memo')).uncheck()
    await byTest(page, 'thank-you-card-next').click()
    await expect(byTest(page, 'thank-you-card-pin')).toBeVisible()

    await page.reload()
    await expect(memoField(page)).toHaveValue('')
    // an empty memo goes out as the card's word
    await amountField(page).fill('5')
    await byTest(page, 'thank-you-card-next').click()
    await expect(byTest(page, 'thank-you-card-pin')).toBeVisible()
    expect(graphql.sentFor('createThankYouCardPayment')[2].variables).toMatchObject({
      memo: text('thank-you-card.receive.default-memo'),
    })
  })

  test('says how many tries are left, and what ends the payment', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: TARGET,
      createThankYouCardPayment: PAYMENT,
      confirmThankYouCardPayment: {
        status: 'WRONG_PIN',
        attemptsLeft: 2,
        payerName: null,
        amount: null,
      },
    })
    await amountField(page).fill('5')
    await byTest(page, 'thank-you-card-next').click()
    await typePin(page, '111111')
    await expect(
      page.getByText(text('thank-you-card.status.WRONG_PIN'), { exact: false }),
    ).toContainText(text('thank-you-card.receive.attempts-left', { n: 2 }))
    await expect(byTest(page, 'thank-you-card-pin')).toHaveValue('')

    graphql.answer({
      confirmThankYouCardPayment: {
        status: 'NOT_ENOUGH_GDD',
        attemptsLeft: null,
        payerName: null,
        amount: null,
      },
    })
    await typePin(page, '222222')
    await expect(page.getByText(text('thank-you-card.status.NOT_ENOUGH_GDD'))).toBeVisible()

    graphql.answer({
      confirmThankYouCardPayment: {
        status: 'BLOCKED_NOW',
        attemptsLeft: 0,
        payerName: null,
        amount: null,
      },
    })
    await typePin(page, '333333')
    await expect(page.getByText(text('thank-you-card.status.BLOCKED_NOW'))).toBeVisible()
    await expect(byTest(page, 'thank-you-card-pin')).toHaveCount(0)
  })

  test('goes back from the PIN to the amount', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `dk/${SCANNED}`, {
      thankYouCardPaymentTarget: TARGET,
      createThankYouCardPayment: PAYMENT,
    })
    await amountField(page).fill('5')
    await byTest(page, 'thank-you-card-next').click()
    await page.getByText(text('form.cancel'), { exact: true }).click()
    // the old wallet writes it out with two places once the field was left
    await expect(amountField(page)).toHaveValue(/^5(,00)?$/)
  })
})
