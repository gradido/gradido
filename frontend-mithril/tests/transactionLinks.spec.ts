// AI-GENERATED — not an architecture reference
// The open links of the member, under the decay on the booking list's first page: their sum in a
// row, which opens on the links themselves, five at a time, each with its menu.
import type { Page } from '@playwright/test'
import { expect, Failure, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const NOW = new Date('2026-12-20T10:00:00Z')

function row(id: number, typeId: string, amount: string, balance: string) {
  return {
    __typename: 'Transaction',
    id,
    typeId,
    amount,
    balance,
    previousBalance: '0',
    balanceDate: NOW.toISOString(),
    memo: '',
    linkedUser: null,
    decay: { decay: '0', start: null, end: null, duration: null },
    linkId: null,
    viaThankYouCard: false,
    thankYouCardLabel: null,
    greeting: null,
    picture: null,
    reaction: null,
    canReact: false,
  }
}

const DECAY_ROW = {
  ...row(-1, 'DECAY', '-0.3', '69.7'),
  decay: {
    decay: '-0.3',
    start: '2026-12-18T15:30:00.000Z',
    end: NOW.toISOString(),
    duration: 152_400,
  },
}
const SUMMARY_ROW = row(-2, 'LINK_SUMMARY', '-30', '0')
const BOOKING = {
  ...row(7, 'RECEIVE', '100', '100'),
  memo: 'Für den Garten',
  linkedUser: {
    communityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
    communityName: 'Gradido Entwicklung',
    gradidoID: '3c4d5e6f-7081-4a92-8b3c-4d5e6f708192',
    alias: 'mona',
    avatarColorIndex: 3,
    avatarUpdatedAt: null,
  },
}

/** `transactionList` with `linkCount` links not redeemed; the sum row only where `summary`. */
function list(linkCount: number, summary = true) {
  return {
    balance: {
      __typename: 'Balance',
      balance: '69.7',
      balanceGDT: null,
      count: 1,
      linkCount,
      openLinkCount: 2,
    },
    transactions: summary ? [DECAY_ROW, SUMMARY_ROW, BOOKING] : [DECAY_ROW, BOOKING],
  }
}

function link(id: number, more: Record<string, unknown> = {}) {
  return {
    __typename: 'TransactionLink',
    id,
    amount: '20',
    holdAvailableAmount: '20.5',
    memo: 'Danke für die Kirschen aus Deinem Garten',
    link: `http://localhost/redeem/CODE${id}`,
    createdAt: '2026-12-06T10:00:00.000Z',
    validUntil: '2027-01-03T10:00:00.000Z',
    redeemedAt: null,
    greeting: null,
    ...more,
  }
}
const OPEN = link(1)
const EXPIRED = link(2, {
  amount: '10',
  holdAvailableAmount: '10',
  memo: 'Für die Fahrt',
  validUntil: '2026-12-01T10:00:00.000Z',
})

const links = (...rows: ReturnType<typeof link>[]) => ({ links: rows })

const summary = (page: Page) => page.locator('.transaction-slot-link')
const linkRows = (page: Page) => page.locator('.transaction-link')
const menu = (page: Page, index: number) => linkRows(page).nth(index).getByRole('button')
const entry = (page: Page, name: string) => page.getByRole('menuitem', { name })
const window = (page: Page) => page.locator('.modal-content').filter({ visible: true })

// the rows as wide as the old list is, and no gold edge at the window's foot over a row
const pictureFrame = (page: Page) =>
  page.addStyleTag({
    content: '.gdd-transaction-list { max-width: 704px } .goldrand { display: none }',
  })

test.beforeEach(({ page }) => page.clock.install({ time: NOW }))

test('sums up the open links under the decay', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'transactions', { transactionList: list(3) })
  await expect(summary(page)).toContainText(text('gdd_per_link.links_sum'))
  await expect(summary(page)).toContainText(text('gdd_per_link.links_open', { n: 2 }))
  await expect(summary(page)).toContainText('30,00')
  // the links are the server's to give only once they are asked for
  expect(graphql.sentFor('listTransactionLinks')).toHaveLength(0)
  await pictureFrame(page)
  await sameElementPicture(summary(page), info, 'transaction-links-summary')
})

test('has no sum where no link holds anything', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'transactions', { transactionList: list(0, false) })
  await expect(page.locator('#transaction-7')).toBeVisible()
  await expect(summary(page)).toHaveCount(0)
})

test('opens on the links, five at a time', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(7),
    listTransactionLinks: ({ currentPage }: { currentPage: number }) =>
      currentPage === 1 ? links(OPEN, EXPIRED, link(3), link(4), link(5)) : links(link(6), link(7)),
  })
  await summary(page).click()
  await expect(linkRows(page)).toHaveCount(5)
  expect(graphql.sentFor('listTransactionLinks')[0].variables).toMatchObject({ currentPage: 1 })

  const open = linkRows(page).nth(0)
  await expect(open.getByTestId('link-validity')).toHaveText(text('gdd_per_link.validUntil'))
  await expect(open).toContainText('3.1.2027')
  await expect(open.getByTestId('link-amount')).toContainText('20,00')
  // what the link has lost since it was made, less than it holds back
  await expect(open.getByTestId('link-decay')).toContainText('0,50')
  await expect(open.getByTestId('link-memo')).toHaveText(OPEN.memo)
  const expired = linkRows(page).nth(1)
  await expect(expired.getByTestId('link-validity')).toHaveText(text('gdd_per_link.expiredOn'))
  await expect(expired.getByTestId('link-decay')).toHaveCount(0)

  const more = page.getByRole('button', { name: text('link-load', { n: 2 }).split(' | ')[1] })
  await pictureFrame(page)
  await sameElementPicture(linkRows(page).nth(0), info, 'transaction-links-open')
  await sameElementPicture(linkRows(page).nth(1), info, 'transaction-links-expired')
  await more.click()
  await expect(linkRows(page)).toHaveCount(7)
  expect(graphql.sentFor('listTransactionLinks')[1].variables).toMatchObject({ currentPage: 2 })
  await expect(more).toHaveCount(0)

  // shut and opened again, the links are asked for anew
  await summary(page).locator('.row').first().click()
  await summary(page).locator('.row').first().click()
  await expect.poll(() => graphql.sentFor('listTransactionLinks').length).toBe(3)
  await expect(linkRows(page)).toHaveCount(5)
})

test('says how many links there are still to load', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(12),
    listTransactionLinks: ({ currentPage }: { currentPage: number }) =>
      currentPage === 3
        ? links(link(11), link(12))
        : links(OPEN, link(3), link(4), link(5), link(6)),
  })
  await summary(page).click()
  await expect(page.getByRole('button', { name: text('link-load-more', { n: 5 }) })).toBeVisible()
})

test.describe('the menu of a link', () => {
  test.beforeEach(async ({ page, graphql, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // a browser without a share sheet, as the desk's mostly are
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    await enterWallet(page, graphql, 'transactions', {
      transactionList: list(2),
      listTransactionLinks: links(OPEN, EXPIRED),
    })
    await summary(page).click()
  })
  const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

  test('copies the link, and its text where there is no share sheet', async ({ page }) => {
    await menu(page, 0).click()
    await entry(page, text('gdd_per_link.copy-link')).click()
    await expect(page.getByText(text('gdd_per_link.link-copied'))).toBeVisible()
    await expect.poll(() => clipboard(page)).toBe(OPEN.link)

    await menu(page, 0).click()
    await entry(page, text('gdd_per_link.share')).click()
    await expect
      .poll(() => clipboard(page))
      .toBe(
        [
          text('gdd_per_link.share-line1', { name: 'bibi', amount: '20' }),
          text('gdd_per_link.share-line2', { memo: OPEN.memo }),
          text('gdd_per_link.share-line3'),
          OPEN.link,
          text('gdd_per_link.share-line4', { date: '3.1.2027' }),
        ].join('\n'),
      )
    await expect(summary(page)).toContainText(OPEN.memo)
  })

  test('writes the mail for the member’s own mail program', async ({ page }) => {
    await menu(page, 0).click()
    const mail = entry(page, text('gdd_per_link.by-email'))
    const href = decodeURIComponent((await mail.getAttribute('href')) ?? '')
    expect(href).toContain(
      `mailto:?subject=${text('gdd_per_link.email-subject', { name: 'bibi' })}`,
    )
    expect(href).toContain(`\r\n${OPEN.link}\r\n`)
  })

  test('shows the code of the link', async ({ page }) => {
    await menu(page, 0).click()
    await entry(page, text('qrCode')).click()
    await expect(window(page)).toContainText(text('qrCode'))
    await expect(window(page)).toContainText(OPEN.link)
    await window(page)
      .getByRole('button', { name: text('form.close') })
      .click()
    await expect(window(page)).toHaveCount(0)
  })

  test('of an expired link offers no way to hand it on', async ({ page }) => {
    await menu(page, 1).click()
    await expect(entry(page, text('delete'))).toBeVisible()
    for (const name of ['gdd_per_link.copy-link', 'gdd_per_link.share', 'qrCode']) {
      await expect(entry(page, text(name))).toHaveCount(0)
    }
  })
})

test('deletes a link after asking, and asks for both lists anew', async ({
  page,
  graphql,
}, info) => {
  let deleted = false
  await enterWallet(page, graphql, 'transactions', {
    transactionList: () => list(deleted ? 1 : 2),
    listTransactionLinks: () => (deleted ? links(OPEN) : links(OPEN, EXPIRED)),
    deleteTransactionLink: () => {
      deleted = true
      return true
    },
  })
  await summary(page).click()
  await expect(linkRows(page)).toHaveCount(2)
  const bookingLists = graphql.sentFor('transactionList').length
  const balances = graphql.sentFor('balance').length
  await menu(page, 1).click()
  await entry(page, text('delete')).click()
  await expect(window(page)).toContainText(text('gdd_per_link.delete-the-link'))
  await expect(window(page)).toContainText(EXPIRED.link)
  // the old wallet's button says "Ok"; the Mithril wallet's what it does
  const yes = info.project.name.startsWith('old') ? 'Ok' : text('delete')
  await window(page).getByRole('button', { name: yes, exact: true }).click()
  await expect(page.getByText(text('gdd_per_link.deleted'))).toBeVisible()
  expect(graphql.sentFor('deleteTransactionLink')[0].variables).toEqual({ id: EXPIRED.id })
  await expect(linkRows(page)).toHaveCount(1)
  expect(graphql.sentFor('listTransactionLinks').at(-1)?.variables).toMatchObject({
    currentPage: 1,
  })
  await expect.poll(() => graphql.sentFor('transactionList').length).toBeGreaterThan(bookingLists)
  // what the link held back is the member's again; the old wallet reads it in the booking list
  if (!info.project.name.startsWith('old')) {
    await expect.poll(() => graphql.sentFor('balance').length).toBeGreaterThan(balances)
  }
})

test('keeps the question, its button locked, while the link is deleted', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet shuts the question at once')
  const deleted = Promise.withResolvers<boolean>()
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(2),
    listTransactionLinks: links(OPEN, EXPIRED),
    deleteTransactionLink: () => deleted.promise,
  })
  await summary(page).click()
  await menu(page, 1).click()
  await entry(page, text('delete')).click()
  const yes = window(page).getByRole('button', { name: text('delete'), exact: true })
  await yes.click()
  await expect(yes).toBeDisabled()
  deleted.resolve(true)
  await expect(window(page)).toHaveCount(0)
  await expect(page.getByText(text('gdd_per_link.deleted'))).toBeVisible()
})

test('says where the links could not be asked for, and asks again', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet says so with no way to ask again')
  let failed = false
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(2),
    listTransactionLinks: () => {
      if (failed) {
        return links(OPEN, EXPIRED)
      }
      failed = true
      return new Failure('down')
    },
  })
  await summary(page).click()
  await expect(summary(page).getByText(text('wait.failed'))).toBeVisible()
  await summary(page)
    .getByRole('button', { name: text('wait.retry') })
    .click()
  await expect(linkRows(page)).toHaveCount(2)
})
