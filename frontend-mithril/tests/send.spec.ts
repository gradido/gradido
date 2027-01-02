// AI-GENERATED — not an architecture reference
// Sending: Gradido to a member, a link to hand on, a letter -- the form, the check, the answer.
import type { Locator, Page, TestInfo } from '@playwright/test'
import { BIBI, tokenOf } from '../test/member'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const HOME = {
  __typename: 'Community',
  foreign: false,
  uuid: '11111111-1111-4111-8111-111111111111',
  name: 'Gradido Entwicklung',
  description: 'Die lokale Entwicklungsumgebung',
  url: 'http://localhost/api/',
}
const OTHER = {
  __typename: 'Community',
  foreign: true,
  uuid: '22222222-2222-4222-8222-222222222222',
  name: 'Gradido Akademie',
  description: 'Die andere',
  url: 'https://akademie.gradido.net/api/',
}
const MONA = {
  __typename: 'User',
  alias: 'mona',
  gradidoID: 'c0ffee00-0000-4000-8000-000000000001',
}

const byTest = (page: Page, id: string) => page.getByTestId(id)
const label = (page: Page, key: string) => page.getByLabel(text(key), { exact: true })
const check = (page: Page) => page.getByRole('button', { name: text('form.check_now') })
// the navbar over the page on a phone names the wallet's port, one for each wallet
const port = (page: Page) => byTest(page, 'gradido-address-host')

// Beside the old wallet's form stand the contacts (step 14), above it on a phone: the views are
// compared as wide as the old form is, and on whole pixels, where what stands above them put them
// on different fractions of one
async function sendPicture(page: Page, view: Locator, info: TestInfo, name: string) {
  // the old page beside its contacts column; the gold edge stands fixed over whatever is at the
  // bottom of the window, and the old page is higher
  await page.addStyleTag({
    content:
      '.main-content > :last-child { max-width: 704.671875px } .goldrand { visibility: hidden }',
  })
  await view.evaluate((element) => {
    const top = element.getBoundingClientRect().top + window.scrollY
    Object.assign(element.style, { position: 'relative', top: `${Math.ceil(top) - top}px` })
  })
  await sameElementPicture(view, info, name, [port(page)])
}

async function openSend(page: Page, graphql: Parameters<typeof enterWallet>[1], more = {}) {
  await enterWallet(page, graphql, 'send', { reachableCommunities: [HOME], ...more })
}

test('sends Gradido to a member after a look at the check', async ({ page, graphql }, info) => {
  await openSend(page, graphql, { user: MONA, sendCoins: true })
  const form = page.locator('.transaction-form')
  await expect(form.getByText(HOME.name)).toBeVisible()
  await label(page, 'form.recipient').fill('mona')
  await label(page, 'form.amount').fill('12,5')
  await label(page, 'form.message').fill('Für die Blumen.')
  await expect(check(page)).toBeEnabled()
  await sendPicture(page, form, info, 'send-form')
  await check(page).click()

  const confirm = page.locator('.transaction-confirm-send')
  await expect(confirm.getByText('mona', { exact: true })).toBeVisible()
  expect(graphql.sentFor('user').map((sent) => sent.variables)).toEqual([
    { identifier: 'mona', communityIdentifier: HOME.uuid },
  ])
  await sendPicture(page, confirm, info, 'send-check')

  await confirm.getByRole('button', { name: text('form.send_now') }).click()
  await expect(page.getByText(text('form.send_transaction_success'))).toBeVisible()
  expect(graphql.sentFor('sendCoins').map((sent) => sent.variables)).toEqual([
    {
      recipientCommunityIdentifier: HOME.uuid,
      recipientIdentifier: 'mona',
      amount: '12.5',
      memo: 'Für die Blumen.',
    },
  ])
})

test('goes back from the check to the form as it was filled', async ({ page, graphql }) => {
  await openSend(page, graphql, { user: MONA })
  await label(page, 'form.recipient').fill('mona')
  await label(page, 'form.amount').fill('12,5')
  await label(page, 'form.message').fill('Für die Blumen.')
  await check(page).click()
  await page
    .locator('.transaction-confirm-send')
    .getByRole('button', { name: text('back') })
    .click()
  await expect(label(page, 'form.recipient')).toHaveValue('mona')
  // the old wallet writes it back with a point
  await expect(label(page, 'form.amount')).toHaveValue(/^12[,.]5$/)
  await expect(label(page, 'form.message')).toHaveValue('Für die Blumen.')
})

test('says why a transfer did not go through', async ({ page, graphql }) => {
  await openSend(page, graphql, { user: MONA, sendCoins: new Failure('Not enough balance') })
  await label(page, 'form.recipient').fill('mona')
  await label(page, 'form.amount').fill('5')
  await label(page, 'form.message').fill('Für die Blumen.')
  await check(page).click()
  await page.getByRole('button', { name: text('form.send_now') }).click()
  await expect(page.getByText(text('form.send_transaction_error'))).toBeVisible()
  await expect(page.getByText('Not enough balance')).toBeVisible()
  await page.getByRole('button', { name: text('form.close') }).click()
  await expect(label(page, 'form.recipient')).toHaveValue('mona')
})

test('takes no more than the balance, and nothing from an empty account', async ({
  page,
  graphql,
}) => {
  await openSend(page, graphql)
  await label(page, 'form.recipient').fill('mona')
  await label(page, 'form.amount').fill('100,01')
  await label(page, 'form.message').fill('Für die Blumen.')
  await label(page, 'form.amount').blur()
  await expect(page.getByText(text('form.validation.amount.max', { max: '100' }))).toBeVisible()
  await expect(check(page)).toBeDisabled()
})

test('names the recipient of the address, who stays fixed', async ({ page, graphql }) => {
  await openSend(page, graphql, { user: MONA })
  await page.goto(`send/${HOME.uuid}/mona`)
  await expect(page.locator('.transaction-form').getByText('mona', { exact: true })).toBeVisible()
  await expect(label(page, 'form.recipient')).toHaveCount(0)
})

test('sends nothing where the community of the address cannot be reached', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet takes its own community instead')
  await openSend(page, graphql, { user: MONA })
  await page.goto(`send/${OTHER.uuid}/mona`)
  await expect(page.getByText(text('form.community-not-reachable'))).toBeVisible()
  await expect(check(page)).toHaveCount(0)
  await page.getByRole('button', { name: text('form.close') }).click()
  await expect(label(page, 'form.recipient')).toBeVisible()
})

test('sends to the community of the address once its list came on a second try', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the wait is shown one way in the new wallet')
  await page.clock.install()
  await openSend(page, graphql, {
    user: MONA,
    sendCoins: true,
    reachableCommunities: new Failure('no network'),
  })
  await page.goto(`send/${OTHER.uuid}/mona`)
  const retry = page.getByRole('button', { name: text('wait.retry') })
  await expect(retry).toBeVisible()
  graphql.answer({ reachableCommunities: [HOME, OTHER] })
  // a server that just failed is not asked again at once (Resource.getMinAgeMs)
  await page.clock.fastForward(1_000)
  await retry.click()
  await label(page, 'form.amount').fill('10')
  await label(page, 'form.message').fill('Für die Blumen.')
  await check(page).click()
  await page.getByRole('button', { name: text('form.send_now') }).click()
  await expect(page.getByText(text('form.send_transaction_success'))).toBeVisible()
  expect(graphql.sentFor('sendCoins')[0].variables).toMatchObject({
    recipientCommunityIdentifier: OTHER.uuid,
    recipientIdentifier: 'mona',
  })
})

test('offers the communities to choose where there are several', async ({ page, graphql }) => {
  await openSend(page, graphql, { reachableCommunities: [HOME, OTHER] })
  await page.getByRole('button', { name: HOME.name }).click()
  await page.getByRole('menuitem', { name: OTHER.name }).click()
  await expect(page.getByRole('button', { name: OTHER.name })).toBeVisible()
  // a community named with the recipient is chosen with it
  await label(page, 'form.recipient').fill(`${HOME.uuid}/mona`)
  await expect(page.getByRole('button', { name: OTHER.name })).toHaveCount(0)
  await expect(page.locator('.community-switch').getByText(HOME.name)).toBeVisible()
})

test('keeps the community named with the recipient after the check', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet writes back the user alone')
  await openSend(page, graphql, { reachableCommunities: [HOME, OTHER], user: MONA })
  await label(page, 'form.recipient').fill(`${HOME.uuid}/mona`)
  await label(page, 'form.amount').fill('10')
  await label(page, 'form.message').fill('Für die Blumen.')
  await check(page).click()
  await page
    .locator('.transaction-confirm-send')
    .getByRole('button', { name: text('back') })
    .click()
  await expect(label(page, 'form.recipient')).toHaveValue(`${HOME.uuid}/mona`)
  await expect(page.locator('.community-switch').getByText(HOME.name)).toBeVisible()
  await expect(page.getByRole('button', { name: HOME.name })).toHaveCount(0)
})

const LINK = {
  __typename: 'TransactionLink',
  id: 41,
  link: 'http://localhost/redeem/a1b2c3d4e5f6a1b2c3d4e5f6',
  amount: '10',
  memo: 'Für die Blumen.',
  validUntil: '2030-01-15T10:00:00.000Z',
  greeting: null,
}

test.describe('a link', () => {
  test('is made after a look at what it holds back, and handed on', async ({
    page,
    graphql,
  }, info) => {
    await openSend(page, graphql, { createTransactionLink: LINK })
    await page.getByRole('button', { name: text('send_per_link') }).click()
    await expect(byTest(page, 'send-greeting-link')).toBeVisible()
    await expect(label(page, 'form.recipient')).toHaveCount(0)
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await check(page).click()

    const confirm = page.locator('.transaction-confirm-link')
    await expect(confirm.getByText(text('form.link_decay_description'))).toBeVisible()
    await sendPicture(page, confirm, info, 'send-link-check')
    await confirm.getByRole('button', { name: text('form.generate_now') }).click()

    await expect(page.getByText(text('gdd_per_link.created'))).toBeVisible()
    await expect(page.getByText(LINK.link, { exact: true })).toBeVisible()
    await expect(page.getByRole('img', { name: text('thank-you-cheque.download') })).toBeVisible()
    const cheque = page.waitForEvent('download')
    await byTest(page, 'downloadCheque').click()
    expect((await cheque).suggestedFilename()).toMatch(/\.png$/)
    expect(graphql.sentFor('createTransactionLink').map((sent) => sent.variables)).toEqual([
      { amount: '10', memo: 'Für die Blumen.' },
    ])
    await page.getByRole('button', { name: text('form.close') }).click()
    await expect(label(page, 'form.amount')).toHaveValue('')
  })

  test('takes no more than the balance can hold back for the days it waits', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet says so at its check only')
    await openSend(page, graphql)
    await page.getByRole('button', { name: text('send_per_link') }).click()
    await label(page, 'form.amount').fill('100')
    await label(page, 'form.amount').blur()
    // the most a link of 100 GDD's balance can hold, whatever the factor of its days
    const [before, after] = text('form.validation.amount.max', { max: '#' }).split('#')
    await expect(page.getByText(new RegExp(`^${before}9\\d[.,]\\d\\d${after}$`))).toBeVisible()
  })
})

test.describe('a letter', () => {
  const fillLetter = async (page: Page) => {
    await page.getByRole('button', { name: text('send_email') }).click()
    await label(page, 'form.recipient').fill('mona')
    await label(page, 'form.subject').fill('Die Blumen')
    await label(page, 'form.message').fill('Danke für die Blumen.')
    await page.getByRole('button', { name: text('form.sendEmail') }).click()
  }

  test('goes out to a member', async ({ page, graphql }) => {
    await openSend(page, graphql, { sendEmail: true })
    await fillLetter(page)
    await expect(page.getByText(text('form.send_email_success'))).toBeVisible()
    expect(graphql.sentFor('sendEmail').map((sent) => sent.variables)).toEqual([
      {
        recipientCommunityIdentifier: HOME.uuid,
        recipientIdentifier: 'mona',
        subject: 'Die Blumen',
        memo: 'Danke für die Blumen.',
      },
    ])
  })

  test('goes out to the member the address names', async ({ page, graphql }) => {
    await openSend(page, graphql, { user: MONA, sendEmail: true })
    await page.goto(`send/${HOME.uuid}/mona`)
    await page.getByRole('button', { name: text('send_email') }).click()
    await label(page, 'form.subject').fill('Die Blumen')
    await label(page, 'form.message').fill('Danke für die Blumen.')
    await page.getByRole('button', { name: text('form.sendEmail') }).click()
    await expect(page.getByText(text('form.send_email_success'))).toBeVisible()
    expect(graphql.sentFor('sendEmail').map((sent) => sent.variables)).toEqual([
      {
        recipientCommunityIdentifier: HOME.uuid,
        recipientIdentifier: 'mona',
        subject: 'Die Blumen',
        memo: 'Danke für die Blumen.',
      },
    ])
  })

  test("says in the wallet's words why it did not go out", async ({ page, graphql }) => {
    await openSend(page, graphql, {
      sendEmail: new Failure('You cannot send an email to yourself'),
    })
    await fillLetter(page)
    await expect(page.getByText(text('form.send_email_error'))).toBeVisible()
    await expect(
      page.getByText(text('form.sendemailerror.youCannotSendEmailToYourself')),
    ).toBeVisible()
    await page.getByRole('button', { name: text('form.close') }).click()
    await expect(label(page, 'form.subject')).toHaveValue('Die Blumen')
  })
})

test.describe('a recipient nobody has', () => {
  const press = async (page: Page, recipient: string) => {
    await label(page, 'form.recipient').fill(recipient)
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await check(page).click()
  }

  test('is said with the name as typed, and the form comes back as it was', async ({
    page,
    graphql,
  }, info) => {
    await openSend(page, graphql, { user: new Failure('User not found') })
    await press(page, 'mono')
    const notFound = byTest(page, 'recipient-not-found')
    await expect(byTest(page, 'recipient-not-found-title')).toHaveText(
      text('form.recipient-not-found.title-username', { community: HOME.name }),
    )
    await expect(byTest(page, 'recipient-not-found-identifier')).toHaveText('mono')
    await expect(byTest(page, 'recipient-not-found-title')).toBeFocused()
    await sendPicture(page, notFound, info, 'send-recipient-not-found')
    await byTest(page, 'recipient-not-found-change').click()
    await expect(label(page, 'form.recipient')).toHaveValue('mono')
  })

  test('offers another community where there is one', async ({ page, graphql }) => {
    await openSend(page, graphql, {
      reachableCommunities: [HOME, OTHER],
      user: new Failure('User not found'),
    })
    await press(page, 'mono')
    await byTest(page, 'recipient-not-found-choose-community').click()
    await expect(label(page, 'form.recipient')).toHaveValue('mono')
  })

  test('with an e-mail address gets a link by mail', async ({ page, graphql }) => {
    await openSend(page, graphql, {
      user: new Failure('User not found'),
      createTransactionLink: LINK,
    })
    await press(page, 'mona@example.org')
    await expect(byTest(page, 'recipient-not-found-title')).toHaveText(
      text('form.recipient-not-found.title-email', { community: HOME.name }),
    )
    await byTest(page, 'recipient-not-found-send-by-email').click()
    await expect(byTest(page, 'thank-you-greeting-done-title')).toHaveText(
      text('thank-you-greeting.done.title-for-address', { address: 'mona@example.org' }),
    )
    expect(graphql.sentFor('createTransactionLink').map((sent) => sent.variables)).toEqual([
      { amount: '10', memo: 'Für die Blumen.' },
    ])
  })

  test('that the transfer finds gone after the check leads there too', async ({
    page,
    graphql,
  }) => {
    await openSend(page, graphql, {
      user: MONA,
      sendCoins: new Failure('The recipient user was not found'),
    })
    await press(page, 'mona')
    await page.getByRole('button', { name: text('form.send_now') }).click()
    await expect(byTest(page, 'recipient-not-found')).toBeVisible()
  })
})

test.describe('the question who it is', () => {
  test('takes no second press while it is on its way', async ({ page, graphql }) => {
    const held = Promise.withResolvers<unknown>()
    await openSend(page, graphql, { user: () => held.promise })
    await label(page, 'form.recipient').fill('mona')
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    const submit = page.locator('.transaction-form button[type="submit"]')
    await check(page).click()
    await expect(submit).toBeDisabled()
    await label(page, 'form.message').press('Enter')
    held.resolve(MONA)
    await expect(page.locator('.transaction-confirm-send')).toBeVisible()
    expect(graphql.sentFor('user')).toHaveLength(1)
  })

  test('gives the form back where no answer comes', async ({ page, graphql }) => {
    await page.clock.install()
    await openSend(page, graphql, { user: () => new Promise(() => undefined) })
    await label(page, 'form.recipient').fill('mona')
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    const submit = page.locator('.transaction-form button[type="submit"]')
    await check(page).click()
    await expect(submit).toBeDisabled()
    await page.clock.fastForward(15_000)
    await expect(page.getByText(text('form.recipient-not-found.no-answer'))).toBeVisible()
    await expect(check(page)).toBeEnabled()
  })

  test('says nothing more once the page was left', async ({ page, graphql }, info) => {
    test.skip(info.project.name.endsWith('-phone'), 'the way away is the side menu at a desk')
    const held = Promise.withResolvers<unknown>()
    await openSend(page, graphql, { user: () => held.promise })
    await label(page, 'form.recipient').fill('mona')
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await check(page).click()
    await page
      .getByRole('link', { name: text('navigation.transactions') })
      .first()
      .click()
    // left is what is no longer drawn: until then the answer is told on the page it is for
    await expect(page.getByRole('heading', { name: text('pageTitle.transactions') })).toBeVisible()
    held.resolve(new Failure('the line broke'))
    await settled(page)
    await expect(page.getByText('the line broke')).toHaveCount(0)
  })

  test('is not asked of a member of another community', async ({ page, graphql }) => {
    await openSend(page, graphql, { reachableCommunities: [HOME, OTHER] })
    await label(page, 'form.recipient').fill(`${OTHER.uuid}/mona`)
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await check(page).click()
    await expect(page.locator('.transaction-confirm-send').getByText(OTHER.name)).toBeVisible()
    expect(graphql.sentFor('user')).toHaveLength(0)
  })
})

test.describe('a picture with a transfer', () => {
  test('goes with it as chosen', async ({ page, graphql }, info) => {
    await openSend(page, graphql, { user: MONA, sendCoins: true })
    await byTest(page, 'send-picture-choose').click()
    await byTest(page, 'thank-you-greeting-motif-bouquet').click()
    await expect(byTest(page, 'send-picture-thumb')).toBeVisible()
    await expect(byTest(page, 'send-picture-other')).toBeFocused()
    await label(page, 'form.recipient').fill('mona')
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await sendPicture(page, page.locator('.transaction-form'), info, 'send-form-picture')
    await check(page).click()
    await expect(byTest(page, 'confirm-send-picture')).toBeVisible()
    await page.getByRole('button', { name: text('form.send_now') }).click()
    await expect(page.getByText(text('form.send_transaction_success'))).toBeVisible()
    expect(graphql.sentFor('sendCoins')[0].variables).toMatchObject({ motif: 'bouquet' })
  })

  test('is taken away again', async ({ page, graphql }) => {
    await openSend(page, graphql)
    await byTest(page, 'send-picture-choose').click()
    await byTest(page, 'thank-you-greeting-motif-bouquet').click()
    await byTest(page, 'send-picture-remove').click()
    await expect(byTest(page, 'send-picture-choose')).toBeFocused()
  })

  test('does not travel to another community', async ({ page, graphql }) => {
    await openSend(page, graphql, { reachableCommunities: [HOME, OTHER] })
    await label(page, 'form.recipient').fill(`${OTHER.uuid}/mona`)
    await expect(byTest(page, 'send-picture-home-only')).toBeVisible()
  })
})

test.describe('the smiley at the message', () => {
  test('puts an emoji where the caret stands, and closes on Esc', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.endsWith('-phone'), 'a phone has its own emoji')
    await openSend(page, graphql)
    await label(page, 'form.message').fill('Danke')
    await byTest(page, 'emoji-picker-toggle').click()
    await byTest(page, 'emoji-picker-emoji').first().click()
    await expect(label(page, 'form.message')).toHaveValue(/^Danke.+$/u)
    await page.keyboard.press('Escape')
    await expect(byTest(page, 'emoji-picker-panel')).toHaveCount(0)
    await expect(label(page, 'form.message')).toBeFocused()
  })

  test('opened by the keyboard, gives the focus to an emoji', async ({ page, graphql }, info) => {
    test.skip(info.project.name.endsWith('-phone'), 'a phone has its own emoji')
    await openSend(page, graphql)
    await byTest(page, 'emoji-picker-toggle').focus()
    await page.keyboard.press('Enter')
    await expect(byTest(page, 'emoji-picker-emoji').first()).toBeFocused()
  })

  test('is not at a phone', async ({ page, graphql }, info) => {
    test.skip(!info.project.name.endsWith('-phone'), 'at a computer it stands there')
    await openSend(page, graphql)
    await expect(label(page, 'form.message')).toBeVisible()
    await expect(byTest(page, 'emoji-picker')).toHaveCount(0)
  })
})

test.describe('the tabs', () => {
  test('open as the address asks, and keep what was typed', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'send?art=link', { reachableCommunities: [HOME] })
    await expect(byTest(page, 'send-greeting-link')).toBeVisible()
    await label(page, 'form.amount').fill('10')
    await label(page, 'form.message').fill('Für die Blumen.')
    await page.getByRole('button', { name: text('send_gdd') }).click()
    await expect(label(page, 'form.recipient')).toBeVisible()
    await expect(label(page, 'form.amount')).toHaveValue('10')
    await expect(label(page, 'form.message')).toHaveValue('Für die Blumen.')
  })
})

test('offers nothing to send from an empty account', async ({ page, graphql }) => {
  await openSend(page, graphql, {
    balance: { __typename: 'Balance', balance: '0', balanceGDT: 0 },
    transactionList: {
      balance: {
        __typename: 'Balance',
        balance: '0',
        balanceGDT: 0,
        count: 0,
        linkCount: 0,
        openLinkCount: 0,
      },
      transactions: [],
    },
  })
  await expect(page.getByText(text('form.no_gdd_available'))).toBeVisible()
  await expect(check(page)).toBeHidden()
})

test('says where the balance did not come, rather than that there is none', async ({
  page,
  graphql,
}, info) => {
  test.skip(
    info.project.name.startsWith('old'),
    'the old wallet takes a balance that did not come for 0',
  )
  await openSend(page, graphql, { balance: new Failure('no network') })
  await expect(
    page.locator('.main-content > :last-child').getByText(text('wait.failed')),
  ).toBeVisible()
  await expect(page.getByText(text('form.no_gdd_available'))).toHaveCount(0)
})

// the long-lived sign-in does not reach a transfer: the password first, then it goes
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
    reachableCommunities: [HOME],
    user: MONA,
    sendCoins: () => {
      if (refused) {
        return true
      }
      refused = true
      return new Failure('403.14 - Password confirmation required')
    },
  })
  await page.goto('send')
  await label(page, 'form.recipient').fill('mona')
  await label(page, 'form.amount').fill('10')
  await label(page, 'form.message').fill('Für die Blumen.')
  await check(page).click()
  await page.getByRole('button', { name: text('form.send_now') }).click()
  await expect(asks).toBeVisible()
  graphql.answer({ login: bibi() })
  graphql.renewToken(tokenOf(BIBI, { iat: 2, exp: 602 }))
  await asks.locator('input[type="password"]').fill('Aa12345_')
  await asks.locator('button[type="submit"]').click()
  await expect(page.getByText(text('form.send_transaction_success'))).toBeVisible()
  expect(graphql.sentFor('sendCoins')).toHaveLength(2)
})

// the admin's link into a member's wallet ends on the form: under the navbar, where that stays
test('brings the form into view where the address names it', async ({ page, graphql }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await enterWallet(page, graphql, `send/${HOME.uuid}/mona?art=email#send-form`, {
    reachableCommunities: [HOME],
    user: MONA,
  })
  const form = page.locator('#send-form')
  await expect(form).toBeInViewport()
  await expect
    .poll(() =>
      form.evaluate((element) => {
        const bar = document.querySelector('.navbar-element')
        const stays = bar && getComputedStyle(bar).position === 'fixed'
        const room = stays ? bar.getBoundingClientRect().bottom : 0
        const { top } = element.getBoundingClientRect()
        // the old wallet's contacts come in after the scroll, and push the form down a little
        return top >= Math.floor(room) && top < innerHeight / 2
      }),
    )
    .toBe(true)
})
