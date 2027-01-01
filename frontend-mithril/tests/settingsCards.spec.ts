// AI-GENERATED — not an architecture reference
// The two cards of the settings: the Gradido card, printed and given away, and the thank-you
// card, which pays with a PIN.
import type { Page } from '@playwright/test'
import { BIBI } from '../test/member'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

declare global {
  interface Window {
    /** the pictures of each page handed to the printer */
    printed: string[][]
  }
}

const card = (page: Page) => page.locator('.main-content .card.appBoxShadow:visible')
// some windows of the old wallet are drawn by a component of its own (AppModal)
const modal = (page: Page) => page.locator('.modal.show, .modal-overlay')
const printed = (page: Page) => page.evaluate(() => window.printed)

// the sheet is printed out of a frame of its own
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const top = window.top as Window
    top.printed ??= []
    window.print = () => {
      top.printed.push([...document.images].map(({ src }) => src))
    }
  }),
)

test.describe('the Gradido card', () => {
  const ADDRESS = 'settings/gradido-card'
  const NAMED = bibi({ alias: 'bibi' })
  const preview = (page: Page) => page.getByTestId('gradido-card-preview')
  const contact = (page: Page) => page.locator('textarea#gradido-card-contact')
  const realName = (page: Page) =>
    page.locator('[aria-labelledby="gradido-card-real-name gradido-card-real-name-print"]')
  const heading = (page: Page) => page.getByLabel(text('gradido-card.contact-print-heading'))
  const source = (page: Page) => preview(page).getAttribute('src')

  test('is drawn as the page opens, and anew with what is typed', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, ADDRESS, {}, NAMED)
    await expect(preview(page)).toBeVisible()
    // the address, on the card and in the bar over it, names the port the wallet runs on
    await sameElementPicture(card(page), info, 'gradido-card', [
      preview(page),
      page.getByTestId('gradido-address-host'),
    ])
    const empty = await source(page)
    await contact(page).fill('Telefon 0123\n\n  bibi@bloxberg.de ')
    await expect(page.getByTestId('gradido-card-contact-count')).toHaveText(
      text('gradido-card.contact-count', { count: 2, max: 5 }),
    )
    await expect.poll(() => source(page)).not.toBe(empty)
    const lines = await source(page)
    await heading(page).uncheck()
    await expect.poll(() => source(page)).not.toBe(lines)
    await contact(page).fill('1\n2\n3\n4\n5\n6')
    await expect(page.getByTestId('gradido-card-contact-count')).toHaveText(
      text('gradido-card.contact-too-many', { max: 5 }),
    )
  })

  test('says where it could not be drawn, and draws it again', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet leaves the place empty')
    await page.route('**/img/gdd-coin.png', (route) => route.abort())
    await enterWallet(page, graphql, ADDRESS, {}, NAMED)
    const again = page.getByRole('button', { name: text('wait.retry') })
    await expect(again).toBeVisible()
    await page.unroute('**/img/gdd-coin.png')
    await again.click()
    await expect(preview(page)).toBeVisible()
  })

  test('keeps what was chosen on this device, for this member alone', async ({ page, graphql }) => {
    await page.addInitScript(() =>
      localStorage.setItem('gradido-card-contact:somebody-else', 'fremd'),
    )
    await enterWallet(page, graphql, ADDRESS, {}, NAMED)
    await expect(contact(page)).toHaveValue('')
    await expect(realName(page)).toBeChecked()
    await contact(page).fill('Telefon 0123')
    await realName(page).uncheck()
    await heading(page).uncheck()
    const kept = await page.evaluate(
      (member) =>
        ['contact', 'real-name', 'contact-heading'].map((name) =>
          localStorage.getItem(`gradido-card-${name}:${member}`),
        ),
      BIBI,
    )
    expect(kept).toEqual(['Telefon 0123', '0', '0'])
    await page.reload()
    await expect(contact(page)).toHaveValue('Telefon 0123')
    await expect(realName(page)).not.toBeChecked()
    await expect(heading(page)).not.toBeChecked()
  })

  test('goes to the printer ten times on a page, and as a picture under the name on it', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, ADDRESS, { avatarFull: null }, NAMED)
    await expect(preview(page)).toBeVisible()
    await page.getByTestId('print-gradido-sheet').click()
    await expect.poll(async () => (await printed(page)).length).toBe(1)
    const [sheet] = await printed(page)
    expect(sheet).toHaveLength(10)
    // the one shown is the one handed over
    expect(new Set(sheet)).toEqual(new Set([await source(page)]))

    const download = page.waitForEvent('download')
    await page.getByTestId('download-gradido-card').click()
    expect((await download).suggestedFilename()).toBe('Gradido Bibi Bloxberg.png')
    await settled(page)
    await realName(page).uncheck()
    const anonymous = page.waitForEvent('download')
    await page.getByTestId('download-gradido-card').click()
    expect((await anonymous).suggestedFilename()).toBe('Gradido bibi.png')
    expect(graphql.sentFor('avatarFull').length).toBeGreaterThanOrEqual(3)
  })

  // shorter than the rules allow: the address would name the member by their ID
  for (const alias of [null, 'bb']) {
    test(`is none without a user name (${alias}), and says so`, async ({ page, graphql }, info) => {
      test.skip(
        !info.project.name.startsWith('old'),
        'every member has a user name since migration 0164 (users.alias NOT NULL, 3 to 20 characters)',
      )
      await enterWallet(page, graphql, ADDRESS, {}, bibi({ alias }))
      await expect(page.getByTestId('gradido-card-empty')).toBeVisible()
      await page.getByTestId('print-gradido-sheet').click()
      await expect(page.getByTestId('gradido-card-needs-username')).toBeVisible()
      expect(await printed(page)).toEqual([])
      await modal(page).locator('.modal-footer button').click()
      await expect(modal(page)).toHaveCount(0)
    })
  }
})

test.describe('the thank-you card', () => {
  const ADDRESS = 'settings/thank-you-card'
  const SETTINGS = {
    __typename: 'ThankYouCardSettings',
    maxPerPayment: '50',
    maxPerDay: '100',
    updatedAt: '2026-11-01T10:00:00.000Z',
  }
  const thankYouCard = (id: number, label: string, blockedAt: string | null = null) => ({
    __typename: 'ThankYouCard',
    id,
    code: `code${id}`,
    label,
    blockedAt,
    createdAt: '2026-11-01T10:00:00.000Z',
  })
  const ACTIVE = thankYouCard(7, 'Geldbeutel')
  const BLOCKED = thankYouCard(3, 'Alte Karte', '2026-10-05T10:00:00.000Z')
  const on = (...thankYouCards: (typeof ACTIVE)[]) => ({
    thankYouCardSettings: SETTINGS,
    thankYouCards,
  })
  const pin = (page: Page) => page.getByTestId('thank-you-card-new-pin')
  const save = (page: Page) => modal(page).getByText(text('form.save'), { exact: true })

  test('is switched on with a PIN, which is hidden until it is asked for', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, ADDRESS)
    await sameElementPicture(card(page), info, 'thank-you-card-off')
    await page.getByTestId('thank-you-card-enable').click()
    await pin(page).fill('258013')
    await expect(pin(page)).toHaveCSS('-webkit-text-security', 'disc')
    await page.getByTestId('thank-you-card-pin-eye').click()
    await expect(pin(page)).toHaveCSS('-webkit-text-security', 'none')
    // refused, the window stands, with what was typed
    graphql.answer({ setThankYouCardSettings: new Failure('PIN too simple') })
    await save(page).click()
    await expect(page.getByText('PIN too simple').first()).toBeVisible()
    // the old wallet empties the field under the refusal
    if (info.project.name.startsWith('old')) {
      await pin(page).fill('258013')
    }
    await expect(pin(page)).toHaveValue('258013')
    graphql.answer({ setThankYouCardSettings: SETTINGS, ...on() })
    await save(page).click()
    await expect(page.getByText(text('thank-you-card.settings.saved'))).toBeVisible()
    await expect(modal(page)).toHaveCount(0)
    await expect(page.getByTestId('thank-you-card-on')).toBeVisible()
    // the new wallet sends the PIN alone: limits saved meanwhile stay
    expect(graphql.sentFor('setThankYouCardSettings').at(-1)?.variables).toEqual(
      info.project.name.startsWith('old')
        ? { pin: '258013', maxPerPayment: '50', maxPerDay: '100' }
        : { pin: '258013' },
    )
  })

  test('forgets a PIN half typed', async ({ page, graphql }) => {
    await enterWallet(page, graphql, ADDRESS, on(ACTIVE))
    const open = card(page).getByText(text('thank-you-card.settings.change-pin'))
    await open.click()
    await pin(page).fill('25')
    await modal(page).getByText(text('form.cancel')).click()
    await expect(modal(page)).toHaveCount(0)
    await open.click()
    await expect(pin(page)).toHaveValue('')
  })

  test('takes new limits, with a comma as well', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, ADDRESS, on(ACTIVE, BLOCKED))
    // the fields of the limits have the look of every field in the new wallet
    // which moves what stands under them, on a phone by parts of a pixel
    if (!info.project.name.endsWith('-phone')) {
      await sameElementPicture(page.getByTestId('thank-you-card-active'), info, 'thank-you-card-on')
    }
    await expect(page.locator('#tyc-max-payment')).toHaveValue('50')
    await page.locator('#tyc-max-payment').fill('12,5')
    graphql.answer({ setThankYouCardLimits: SETTINGS })
    await page.getByTestId('thank-you-card-on').getByText(text('form.save')).click()
    await expect(page.getByText(text('thank-you-card.settings.saved'))).toBeVisible()
    expect(graphql.sentFor('setThankYouCardLimits').map(({ variables }) => variables)).toEqual([
      { maxPerPayment: '12.5', maxPerDay: '100' },
    ])
  })

  test('is made under its name, and printed once on a page', async ({ page, graphql }) => {
    // however soon after the last answer: what was read before the change is not what is so now
    await page.clock.setFixedTime(new Date())
    await enterWallet(page, graphql, ADDRESS, { ...on(), createThankYouCard: ACTIVE })
    await expect(page.getByTestId('thank-you-card-create')).toBeDisabled()
    await page.locator('#tyc-new-label').fill('Geldbeutel')
    graphql.answer(on(ACTIVE))
    await page.getByTestId('thank-you-card-create').click()
    await expect(page.getByTestId('thank-you-card-active')).toBeVisible()
    expect(graphql.sentFor('createThankYouCard').map(({ variables }) => variables)).toEqual([
      { label: 'Geldbeutel' },
    ])
    await settled(page)
    await page.getByTestId('thank-you-card-sheet').click()
    await expect.poll(async () => (await printed(page)).map((sheet) => sheet.length)).toEqual([1])
  })

  test('is blocked after a question, and unblocked while no other pays', async ({
    page,
    graphql,
  }) => {
    await page.clock.setFixedTime(new Date())
    await enterWallet(page, graphql, ADDRESS, {
      ...on(ACTIVE, BLOCKED),
      blockThankYouCard: ACTIVE,
      unblockThankYouCard: ACTIVE,
    })
    await expect(page.getByTestId('thank-you-card-unblock-3')).toBeDisabled()
    await page.getByTestId('thank-you-card-block').click()
    await expect(page.getByTestId('thank-you-card-block-card')).toContainText('Geldbeutel')
    await modal(page)
      .getByRole('button', { name: text('form.cancel') })
      .click()
    await expect(modal(page)).toHaveCount(0)
    expect(graphql.sentFor('blockThankYouCard')).toEqual([])
    await page.getByTestId('thank-you-card-block').click()
    graphql.answer(on(thankYouCard(7, 'Geldbeutel', '2026-12-01T10:00:00.000Z'), BLOCKED))
    await modal(page)
      .getByRole('button', { name: text('thank-you-card.settings.block') })
      .click()
    await expect(page.getByTestId('thank-you-card-unblock-7')).toBeEnabled()
    graphql.answer(on(ACTIVE, BLOCKED))
    await page.getByTestId('thank-you-card-unblock-7').click()
    await expect(page.getByTestId('thank-you-card-active')).toBeVisible()
    expect(graphql.sentFor('blockThankYouCard').map(({ variables }) => variables)).toEqual([
      { cardId: 7 },
    ])
    expect(graphql.sentFor('unblockThankYouCard').map(({ variables }) => variables)).toEqual([
      { cardId: 7 },
    ])
  })

  test('a receipt asks to block the card it names, once', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `${ADDRESS}?block=3`, {
      ...on(ACTIVE, thankYouCard(3, 'Zweite')),
      blockThankYouCard: ACTIVE,
    })
    await expect(page.getByTestId('thank-you-card-block-card')).toContainText('Zweite')
    await expect(page).toHaveURL(/\/settings\/thank-you-card$/)
    expect(graphql.sentFor('blockThankYouCard')).toEqual([])
    await modal(page)
      .getByRole('button', { name: text('thank-you-card.settings.block') })
      .click()
    await settled(page)
    expect(graphql.sentFor('blockThankYouCard').map(({ variables }) => variables)).toEqual([
      { cardId: 3 },
    ])
    await page.reload()
    await expect(page.getByTestId('thank-you-card-on')).toBeVisible()
    await expect(modal(page)).toHaveCount(0)
  })

  for (const named of ['abc', '1.5']) {
    test(`is asked about nothing where the address names no card: ${named}`, async ({
      page,
      graphql,
    }, info) => {
      test.skip(
        named === '1.5' && info.project.name.startsWith('old'),
        'the old wallet asks, and the server refuses',
      )
      await enterWallet(page, graphql, `${ADDRESS}?block=${named}`, on(ACTIVE))
      await expect(page.getByTestId('thank-you-card-active')).toBeVisible()
      await expect(modal(page)).toHaveCount(0)
    })
  }

  test('is switched off', async ({ page, graphql }) => {
    await enterWallet(page, graphql, ADDRESS, {
      ...on(ACTIVE),
      deleteThankYouCardSettings: new Failure('kaputt'),
    })
    await page.getByTestId('thank-you-card-disable').click()
    await expect(page.getByText('kaputt').first()).toBeVisible()
    await settled(page)
    graphql.answer({
      deleteThankYouCardSettings: true,
      thankYouCardSettings: null,
      thankYouCards: [],
    })
    await page.getByTestId('thank-you-card-disable').click()
    await expect(page.getByText(text('thank-you-card.settings.disabled'))).toBeVisible()
    await expect(page.getByTestId('thank-you-card-off')).toBeVisible()
  })
})
