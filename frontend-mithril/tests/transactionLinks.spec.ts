// AI-GENERATED — not an architecture reference
// The open links of the member, under the decay on the booking list's first page: their sum in a
// row, which opens on the links themselves, five at a time, each with its menu.
import type { Page } from '@playwright/test'
import { expect, Failure, test } from './fixtures/graphql'
import { FACE, sameElementPicture } from './fixtures/picture'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

declare global {
  interface Window {
    greetingSheetsPrinted?: number
  }
}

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

test.describe('a greeting among the links', () => {
  const HELP = text('thank-you-greeting.line.help')
  const greetingLink = (id: number, greeting: Record<string, unknown>) =>
    link(id, {
      memo: `${HELP}\nFür die Blumen.`,
      greeting: { motif: null, line: HELP, recipientName: null, hasPicture: false, ...greeting },
    })
  const FOR_MONA = greetingLink(3, { motif: 'bouquet', recipientName: 'Mona' })
  const WITH_PHOTO = greetingLink(4, { hasPicture: true })
  const PHOTO_GONE = greetingLink(5, { hasPicture: true })

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    // the sheet is printed out of a frame of its own
    await page.addInitScript(() => {
      globalThis.print = () => {
        const top = globalThis.top
        if (top) {
          top.greetingSheetsPrinted = (top.greetingSheetsPrinted ?? 0) + 1
        }
      }
    })
  })

  test('is marked with its picture and whom it is for', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, 'transactions', {
      transactionList: list(3),
      listTransactionLinks: links(FOR_MONA, WITH_PHOTO, PHOTO_GONE),
      thankYouGreetingPicture: ({ linkId }: { linkId: number }) => (linkId === 4 ? FACE : null),
    })
    await summary(page).click()
    const [forMona, withPhoto, photoGone] = [0, 1, 2].map((index) => linkRows(page).nth(index))
    await expect(forMona.getByTestId('link-greeting-label')).toHaveText(
      text('thank-you-greeting.list.for', { name: 'Mona' }),
    )
    await expect(
      forMona.getByRole('img', { name: text('thank-you-greeting.motif.bouquet') }),
    ).toBeVisible()
    await expect(withPhoto.getByTestId('link-greeting-label')).toHaveText(
      text('thank-you-greeting.name'),
    )
    // a photo is asked for once its row is in sight
    expect(graphql.sentFor('thankYouGreetingPicture')).toHaveLength(0)
    await photoGone.scrollIntoViewIfNeeded()
    await expect(withPhoto.getByTestId('thank-you-greeting-photo')).toHaveAttribute(
      'src',
      `data:image/jpeg;base64,${FACE}`,
    )
    await expect(photoGone.getByTestId('link-greeting-photo-missing')).toHaveText(
      text('chatThread.imageMissing'),
    )
    await expect(forMona.getByTestId('link-memo')).toHaveText(FOR_MONA.memo.replace('\n', ' '))
    await pictureFrame(page)
    await sameElementPicture(forMona, info, 'transaction-links-greeting')
    await sameElementPicture(photoGone, info, 'transaction-links-greeting-photo-gone')
  })

  test('asks again for a photo that did not come', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet leaves the room empty')
    let failed = false
    await enterWallet(page, graphql, 'transactions', {
      transactionList: list(1),
      listTransactionLinks: links(WITH_PHOTO),
      thankYouGreetingPicture: () => {
        if (failed) {
          return FACE
        }
        failed = true
        return new Failure('down')
      },
    })
    await summary(page).click()
    const again = linkRows(page).getByRole('button', {
      name: `${text('wait.failed')} ${text('wait.retry')}`,
    })
    await expect(again).toBeVisible()
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await again.click()
    await expect(linkRows(page).getByTestId('thank-you-greeting-photo')).toHaveAttribute(
      'src',
      `data:image/jpeg;base64,${FACE}`,
    )
  })

  test('is handed on by mail with its picture, on paper and as a cheque', async ({
    page,
    graphql,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await enterWallet(page, graphql, 'transactions', {
      transactionList: list(1),
      listTransactionLinks: links(FOR_MONA),
    })
    await summary(page).click()
    await menu(page, 0).click()
    const mail = entry(page, text('gdd_per_link.by-email'))
    const href = decodeURIComponent((await mail.getAttribute('href')) ?? '')
    expect(href).toContain(
      `mailto:?subject=${text('thank-you-greeting.share.email-subject', { name: 'bibi' })}`,
    )
    expect(href).toContain(text('thank-you-greeting.share.line1-for', { name: 'Mona' }))
    // the mail program is not opened here: the picture is to be in the clipboard at the tap
    await mail.evaluate((element) =>
      element.addEventListener('click', (event) => event.preventDefault()),
    )
    await mail.click()
    await expect
      .poll(() =>
        page.evaluate(async () => (await navigator.clipboard.read()).flatMap((item) => item.types)),
      )
      .toContain('image/png')

    await menu(page, 0).click()
    await entry(page, text('thank-you-greeting.paper.print')).click()
    await expect.poll(() => page.evaluate(() => globalThis.top?.greetingSheetsPrinted)).toBe(1)

    await menu(page, 0).click()
    const sheet = page.waitForEvent('download')
    await entry(page, text('thank-you-greeting.paper.save')).click()
    expect((await sheet).suggestedFilename()).toBe(
      `${text('thank-you-greeting.list.for', { name: 'Mona' })}.png`,
    )

    await menu(page, 0).click()
    const cheque = page.waitForEvent('download')
    await entry(page, text('thank-you-cheque.download')).click()
    expect((await cheque).suggestedFilename()).toMatch(/\.png$/)
  })

  test.describe('made once more', () => {
    const byTest = (page: Page, id: string) => page.getByTestId(id)
    const duplicate = async (page: Page) => {
      await summary(page).click()
      await menu(page, 0).click()
      await entry(page, text('gdd_per_link.duplicate')).click()
    }

    test('opens at its words, its picture one step back', async ({ page, graphql }) => {
      await enterWallet(page, graphql, 'transactions', {
        transactionList: list(1),
        listTransactionLinks: links({ ...FOR_MONA, amount: '12.5' }),
      })
      await duplicate(page)
      await expect(page).toHaveURL(/\/thank-you-greeting\?step=words$/)
      await expect(
        page.getByLabel(text('thank-you-greeting.words.for-whom'), { exact: true }),
      ).toHaveValue('Mona')
      await expect(byTest(page, 'thank-you-greeting-line-help')).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await expect(
        page.getByLabel(text('thank-you-greeting.words.own-words'), { exact: true }),
      ).toHaveValue('Für die Blumen.')
      await expect(
        page.getByLabel(text('thank-you-greeting.words.amount'), { exact: true }),
      ).toHaveValue('12,5')
      await page.goBack()
      await expect(page).toHaveURL(/\/thank-you-greeting$/)
      await expect(byTest(page, 'thank-you-greeting-motif-bouquet')).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    test('takes its photo along once it has come, and sends it as it came', async ({
      page,
      graphql,
    }) => {
      const { promise: comes, resolve: photoComes } = Promise.withResolvers<void>()
      await enterWallet(page, graphql, 'transactions', {
        transactionList: list(1),
        listTransactionLinks: links(WITH_PHOTO),
        thankYouGreetingPicture: FACE,
        small: () => comes.then(() => FACE),
        large: null,
        createTransactionLink: {
          __typename: 'TransactionLink',
          id: 31,
          link: 'http://localhost/redeem/NEW',
          amount: '20',
          memo: WITH_PHOTO.memo,
          validUntil: '2027-01-03T10:00:00.000Z',
          greeting: {
            __typename: 'ThankYouGreeting',
            motif: null,
            line: HELP,
            recipientName: null,
            hasPicture: true,
          },
        },
      })
      await duplicate(page)
      // while it is on its way, the page does not go on: no greeting with another picture
      await expect(byTest(page, 'thank-you-greeting-own')).toHaveAttribute('aria-busy', 'true')
      await expect(byTest(page, 'thank-you-greeting-next')).toBeDisabled()
      photoComes()
      await expect(page).toHaveURL(/\/thank-you-greeting\?step=words$/)
      await byTest(page, 'thank-you-greeting-next').click()
      await byTest(page, 'thank-you-greeting-finish').click()
      await expect(page).toHaveURL(/step=done$/)
      expect(graphql.sentFor('createTransactionLink')[0].variables.greeting).toMatchObject({
        picture: { data: FACE, width: 8, height: 8 },
      })
      // no large one was filed: none goes out
      expect(graphql.sentFor('addThankYouGreetingPicture')).toHaveLength(0)
    })

    test('stays at the picture where its photo does not come, and says so', async ({
      page,
      graphql,
    }) => {
      await enterWallet(page, graphql, 'transactions', {
        transactionList: list(1),
        listTransactionLinks: links(WITH_PHOTO),
        // deleted meanwhile
        thankYouGreetingPicture: null,
        small: null,
        large: null,
      })
      await duplicate(page)
      await expect(byTest(page, 'thank-you-greeting-photo-not-taken-over')).toHaveText(
        text('thank-you-greeting.picture.not-taken-over'),
      )
      await expect(page).toHaveURL(/\/thank-you-greeting$/)
      await byTest(page, 'thank-you-greeting-next').click()
      await expect(
        page.getByLabel(text('thank-you-greeting.words.own-words'), { exact: true }),
      ).toHaveValue('Für die Blumen.')
    })
  })

  test('of an expired greeting is not handed on, only made once more', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'transactions', {
      transactionList: list(1),
      listTransactionLinks: links({ ...FOR_MONA, validUntil: '2026-12-01T10:00:00.000Z' }),
    })
    await summary(page).click()
    await menu(page, 0).click()
    await expect(entry(page, text('gdd_per_link.duplicate'))).toBeVisible()
    for (const name of [
      'gdd_per_link.by-email',
      'thank-you-greeting.paper.print',
      'thank-you-greeting.paper.save',
      'thank-you-cheque.download',
    ]) {
      await expect(entry(page, text(name))).toHaveCount(0)
    }
  })
})

test('makes a plain link once more on the page that sends', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(1),
    listTransactionLinks: links(OPEN),
    reachableCommunities: [
      {
        __typename: 'Community',
        foreign: false,
        uuid: '11111111-1111-4111-8111-111111111111',
        name: 'Gradido Entwicklung',
        description: '',
        url: 'http://localhost/api/',
      },
    ],
  })
  await summary(page).click()
  await menu(page, 0).click()
  await entry(page, text('gdd_per_link.duplicate')).click()
  await expect(page).toHaveURL(/\/send\?art=link$/)
  await expect(page.getByLabel(text('form.amount'), { exact: true })).toHaveValue('20')
  await expect(page.getByLabel(text('form.message'), { exact: true })).toHaveValue(OPEN.memo)
})
