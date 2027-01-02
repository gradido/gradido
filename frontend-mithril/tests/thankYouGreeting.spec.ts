// AI-GENERATED — not an architecture reference
// Writing a thank-you greeting: a picture, the words and the Gradido, a look at the card as the
// other person will see it, then the link to hand on.
import type { Page, TestInfo } from '@playwright/test'
import { BIBI } from '../test/member'
import { expect, Failure, test } from './fixtures/graphql'
import { CHOSEN_PICTURE, SENT_PICTURE, sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const LINK = 'http://localhost/redeem/a1b2c3d4e5f6a1b2c3d4e5f6'
const HELP = text('thank-you-greeting.line.help')

function created(greeting: Record<string, unknown>, more: Record<string, unknown> = {}) {
  return {
    __typename: 'TransactionLink',
    id: 31,
    link: LINK,
    amount: '10',
    memo: `${HELP}\nFür die Blumen.`,
    validUntil: '2030-01-15T10:00:00.000Z',
    greeting: { __typename: 'ThankYouGreeting', hasPicture: false, ...greeting },
    ...more,
  }
}

const byTest = (page: Page, id: string) => page.getByTestId(id)
const next = (page: Page) => byTest(page, 'thank-you-greeting-next')
// the navbar over the page on a phone names the wallet's port, one for each wallet
const port = (page: Page) => byTest(page, 'gradido-address-host')
const amountField = (page: Page) =>
  page.getByLabel(text('thank-you-greeting.words.amount'), { exact: true })
const nameField = (page: Page) =>
  page.getByLabel(text('thank-you-greeting.words.for-whom'), { exact: true })
const wordsField = (page: Page) =>
  page.getByLabel(text('thank-you-greeting.words.own-words'), { exact: true })

// "Weiter" where something does not fit: the old wallet says what once it is pressed, the new one
// keeps it locked and says so as the pointer goes to it
async function nextDespite(page: Page, info: TestInfo) {
  if (info.project.name.startsWith('old')) {
    await next(page).click()
    return
  }
  await expect(next(page)).toBeDisabled()
  // a pointer that comes to it from elsewhere; a locked button hears none, the place around it does
  await page.mouse.move(0, 0)
  await next(page).locator('xpath=..').hover()
}

async function fillWords(page: Page, name = 'Mona') {
  await nameField(page).fill(name)
  await byTest(page, 'thank-you-greeting-line-help').click()
  await wordsField(page).fill('Für die Blumen.')
  await amountField(page).fill('10')
}

test('goes from the picture over the words to the card, and hands the link on', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'thank-you-greeting', {
    createTransactionLink: created({ motif: 'bouquet', line: HELP, recipientName: 'Mona' }),
  })
  const greeting = page.getByTestId('thank-you-greeting')
  await expect(byTest(page, 'thank-you-greeting-motif-heart-leaves')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await byTest(page, 'thank-you-greeting-motif-bouquet').click()
  await expect(byTest(page, 'thank-you-greeting-motif-bouquet')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await sameElementPicture(greeting, info, 'thank-you-greeting-picture', [port(page)])

  await next(page).click()
  await expect(page).toHaveURL(/\/thank-you-greeting\?step=words$/)
  await fillWords(page)
  await sameElementPicture(greeting, info, 'thank-you-greeting-words', [
    port(page),
    // green with a tick in the Mithril wallet, as every field that fits
    nameField(page),
    wordsField(page),
    amountField(page),
  ])

  await next(page).click()
  await expect(page).toHaveURL(/\/thank-you-greeting\?step=preview$/)
  await expect(byTest(page, 'thank-you-greeting-preview-title')).toHaveText(
    text('thank-you-greeting.preview.title-for', { name: 'Mona' }),
  )
  await expect(byTest(page, 'redeem-thanks-paper-line')).toHaveText(HELP)
  await sameElementPicture(greeting, info, 'thank-you-greeting-preview', [port(page)])

  await byTest(page, 'thank-you-greeting-finish').click()
  await expect(page).toHaveURL(/\/thank-you-greeting\?step=done$/)
  expect(graphql.sentFor('createTransactionLink')[0].variables).toEqual({
    amount: '10',
    memo: `${HELP}\nFür die Blumen.`,
    greeting: { motif: 'bouquet', line: HELP, recipientName: 'Mona' },
  })
  await expect(byTest(page, 'thank-you-greeting-done-title')).toHaveText(
    text('thank-you-greeting.done.title-for', { name: 'Mona' }),
  )
  await expect(byTest(page, 'thank-you-greeting-share-text')).toContainText(
    text('thank-you-greeting.share.line1-for', { name: 'Mona' }),
  )
  await expect(byTest(page, 'thank-you-greeting-share-text')).toContainText(LINK)
  const mail = await byTest(page, 'thank-you-greeting-email').getAttribute('href')
  expect(decodeURIComponent(mail ?? '')).toContain(
    text('thank-you-greeting.share.email-subject', { name: 'bibi' }),
  )
  await sameElementPicture(greeting, info, 'thank-you-greeting-done', [
    port(page),
    // the day the link waits to, written by the wallet's clock
    byTest(page, 'thank-you-greeting-done-waits'),
  ])

  // done is done: back does not make a second link
  await page.goBack()
  await expect(page).toHaveURL(/\/transactions$/)
})

test('asks for a first line, takes an own one, and shows all twelve', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'thank-you-greeting', {
    createTransactionLink: created({
      motif: 'heart-leaves',
      line: 'Du bist toll.',
      recipientName: null,
    }),
  })
  await next(page).click()
  await amountField(page).fill('10')
  await nextDespite(page, info)
  await expect(byTest(page, 'thank-you-greeting-line-error')).toHaveText(
    text('thank-you-greeting.words.missing'),
  )
  await expect(page).toHaveURL(/step=words$/)

  await byTest(page, 'thank-you-greeting-all-lines').click()
  for (const group of ['for-something', 'just-so', 'occasion']) {
    await expect(byTest(page, `thank-you-greeting-group-${group}`)).toBeVisible()
  }
  await expect(page.locator('[data-test^="thank-you-greeting-line-"][aria-pressed]')).toHaveCount(
    12,
  )
  await byTest(page, 'thank-you-greeting-own-line').click()
  const ownLine = byTest(page, 'thank-you-greeting-own-line-input')
  if (!info.project.name.startsWith('old')) {
    // an empty own line is told as invalid, also to a screen reader
    await expect(ownLine).toHaveAttribute('aria-invalid', 'true')
  }
  await ownLine.fill('Du bist toll.')
  await expect(ownLine).not.toHaveAttribute('aria-invalid', 'true')
  await expect(byTest(page, 'thank-you-greeting-line-error')).toHaveCount(0)
  await next(page).click()
  await byTest(page, 'thank-you-greeting-finish').click()
  await expect(byTest(page, 'thank-you-greeting-done-title')).toHaveText(
    text('thank-you-greeting.done.title'),
  )
  expect(graphql.sentFor('createTransactionLink')[0].variables).toEqual({
    amount: '10',
    memo: 'Du bist toll.',
    greeting: { motif: 'heart-leaves', line: 'Du bist toll.', recipientName: null },
  })
})

test('takes no more than the balance can carry for the days the link waits', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'thank-you-greeting')
  await next(page).click()
  await fillWords(page)
  await amountField(page).fill('100')
  await nextDespite(page, info)
  await expect(page).toHaveURL(/step=words$/)
  const [tooMuch] = text('form.validation.amount.max', { max: '§' }).split('§')
  await expect(page.getByText(tooMuch, { exact: false })).toBeVisible()
  expect(graphql.sentFor('createTransactionLink')).toHaveLength(0)
})

test('goes back to the words where the balance comes in lower once the card is shown', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet reckons with the balance it had')
  await page.clock.install()
  await enterWallet(page, graphql, 'overview', {}, bibi({ liteToken: 'lite_bibi' }))
  // the balance of the overview is older than an answer may be: the page asks anew, and shows the
  // old one until the answer is here. So old only under the long-lived sign-in: the hour of the
  // token (ten minutes in the specs) is as long as an answer lasts
  await page.evaluate(
    (lite) => localStorage.setItem('gradido-lite-token', lite),
    JSON.stringify({ token: 'lite_bibi', member: BIBI }),
  )
  const lower = Promise.withResolvers<unknown>()
  graphql.answer({ balance: () => lower.promise })
  await page.clock.fastForward('11:00')
  await page.evaluate(() => {
    history.pushState(null, '', 'thank-you-greeting')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await next(page).click()
  await fillWords(page)
  await next(page).click()
  await expect(byTest(page, 'thank-you-greeting-preview')).toBeVisible()

  lower.resolve({ __typename: 'Balance', balance: '5', balanceGDT: 12.5 })
  await expect(page).toHaveURL(/step=words$/)
  const [tooMuch] = text('form.validation.amount.max', { max: '§' }).split('§')
  await expect(page.getByText(tooMuch, { exact: false })).toBeVisible()
  expect(graphql.sentFor('createTransactionLink')).toHaveLength(0)
})

test('goes on to the card by Enter as well', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet goes on by the button only')
  await enterWallet(page, graphql, 'thank-you-greeting')
  await next(page).click()
  await fillWords(page)
  // Enter sends only where the button is not locked, as a browser does it: the draw after the
  // last key unlocks it, a frame later
  await expect(next(page)).toBeEnabled()
  await nameField(page).press('Enter')
  await expect(page).toHaveURL(/step=preview$/)
})

test('starts at the picture where a later step is opened by its address', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'thank-you-greeting?step=preview')
  await expect(page).toHaveURL(/\/thank-you-greeting$/)
  await expect(byTest(page, 'thank-you-greeting-picture')).toBeVisible()
  // the way back goes step by step
  await next(page).click()
  await page.goBack()
  await expect(byTest(page, 'thank-you-greeting-picture')).toBeVisible()
})

test('takes an own photo, cut to the card, and sends it in two sizes', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'thank-you-greeting', {
    createTransactionLink: created({
      motif: null,
      line: HELP,
      recipientName: 'Mona',
      hasPicture: true,
    }),
    addThankYouGreetingPicture: true,
  })
  await byTest(page, 'thank-you-greeting-own')
    .locator('input[type="file"]:not([capture])')
    .setInputFiles(CHOSEN_PICTURE)
  const editor = page.locator('.chat-image-editor')
  await expect(editor).toBeVisible()
  // the old wallet hands it the focus once the window has faded in
  await expect(page.getByTestId('chat-image-editor-done')).toBeFocused()
  await sameElementPicture(editor, info, 'thank-you-greeting-editor', [
    // the picture as the canvas draws it
    page.locator('.chat-image-editor-stage'),
  ])
  await page.getByTestId('chat-image-editor-turn').click()
  await page.getByTestId('chat-image-editor-done').click()
  await expect(editor).toBeHidden()
  await expect(byTest(page, 'thank-you-greeting-photo')).toHaveAttribute('aria-pressed', 'true')
  await expect(byTest(page, 'thank-you-greeting-motif-heart-leaves')).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  await next(page).click()
  await fillWords(page)
  await next(page).click()
  await expect(byTest(page, 'redeem-thanks-paper-photo')).toBeVisible()
  await byTest(page, 'thank-you-greeting-finish').click()
  await expect(byTest(page, 'thank-you-greeting-done-photo')).toBeVisible()
  const [{ variables }] = graphql.sentFor('createTransactionLink')
  expect(variables).toMatchObject({
    greeting: {
      motif: null,
      line: HELP,
      recipientName: 'Mona',
      picture: { data: SENT_PICTURE.data, width: expect.any(Number), height: expect.any(Number) },
    },
  })
  expect(graphql.sentFor('addThankYouGreetingPicture')[0].variables).toMatchObject({
    linkId: 31,
    picture: { data: SENT_PICTURE.data },
  })
  await expect(byTest(page, 'thank-you-greeting-link-hint')).toHaveText(
    text('thank-you-greeting.done.link-hint-photo'),
  )
})

test('says why the link was not made, and keeps what was written', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'thank-you-greeting', {
    createTransactionLink: new Failure('the server is asleep'),
  })
  await next(page).click()
  await fillWords(page)
  await next(page).click()
  await byTest(page, 'thank-you-greeting-finish').click()
  await expect(byTest(page, 'thank-you-greeting-create-error')).toHaveText(/the server is asleep/)
  await expect(page).toHaveURL(/step=preview$/)
  await page.goBack()
  await expect(nameField(page)).toHaveValue('Mona')
})

test('writes another for somebody else, with the same words', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'thank-you-greeting', {
    createTransactionLink: created({ motif: 'heart-leaves', line: HELP, recipientName: 'Mona' }),
  })
  await next(page).click()
  await fillWords(page)
  await next(page).click()
  await byTest(page, 'thank-you-greeting-finish').click()
  await byTest(page, 'thank-you-greeting-another').click()

  await expect(page).toHaveURL(/step=words&greeting=2$/)
  await expect(nameField(page)).toHaveValue('')
  await expect(nameField(page)).toBeFocused()
  await expect(byTest(page, 'thank-you-greeting-line-help')).toHaveAttribute('aria-pressed', 'true')
  await expect(wordsField(page)).toHaveValue('Für die Blumen.')
  // back to the second one's picture, and no further into the first one's steps
  await page.goBack()
  await expect(page).toHaveURL(/\/thank-you-greeting\?greeting=2$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/transactions$/)
})
