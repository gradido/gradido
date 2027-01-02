// AI-GENERATED — not an architecture reference
// "Transaktionen": the member's bookings a page at a time, the decay since the last one on top,
// each booking opening on its calculation; narrowed to one member by the address. And the GDT
// entries on `/gdt`. The summary of the open links: transactionLinks.spec.ts.
import type { Locator, Page, TestInfo } from '@playwright/test'
import { expect, Failure, test } from './fixtures/graphql'
import { FACE, KEPT_FACE, sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const HOME = 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9'
const ELSEWHERE = 'a9b8c7d6-e5f4-4a3b-9c2d-1e0f9a8b7c6d'
const MONA = {
  communityUuid: HOME,
  communityName: 'Gradido Entwicklung',
  gradidoID: '3c4d5e6f-7081-4a92-8b3c-4d5e6f708192',
  alias: 'mona',
  avatarColorIndex: 3,
  avatarUpdatedAt: null,
}
const PETER = {
  communityUuid: ELSEWHERE,
  communityName: 'Gradido Akademie',
  gradidoID: '5e6f7081-92a3-4b4c-9d5e-6f708192a3b4',
  alias: 'peter',
  avatarColorIndex: 5,
  avatarUpdatedAt: null,
}
// what a creation is booked with: the community, by its name
const COMMUNITY = {
  communityUuid: HOME,
  communityName: 'Gradido Entwicklung',
  gradidoID: '00000000-0000-0000-0000-000000000000',
  alias: 'Gradido Entwicklung',
  avatarColorIndex: 1,
  avatarUpdatedAt: null,
}
const DECAY_START = '2021-05-13T17:46:31.000Z'

// named: the old wallet reads a booking through a fragment, which Apollo matches by the type
function booking(id: number, more: Record<string, unknown>) {
  return {
    __typename: 'Transaction',
    id,
    typeId: 'RECEIVE',
    amount: '10',
    balance: '100',
    previousBalance: '90',
    balanceDate: '2026-12-10T09:00:00.000Z',
    memo: 'Für den Garten',
    linkedUser: MONA,
    decay: { decay: '0', start: null, end: null, duration: null },
    linkId: null,
    viaThankYouCard: false,
    thankYouCardLabel: null,
    greeting: null,
    picture: null,
    reaction: null,
    canReact: false,
    ...more,
  }
}

// the decay from the newest booking up to now, the list's virtual first row
const DECAY_ROW = booking(-1, {
  typeId: 'DECAY',
  amount: '-0.3',
  balance: '99.7',
  previousBalance: '0',
  balanceDate: '2026-12-20T10:00:00.000Z',
  memo: '',
  linkedUser: null,
  decay: {
    decay: '-0.3',
    start: '2026-12-18T15:30:00.000Z',
    end: '2026-12-20T10:00:00.000Z',
    duration: 152_400,
  },
})
const SENT = booking(7, {
  typeId: 'SEND',
  amount: '-20',
  balance: '100',
  previousBalance: '120.5',
  balanceDate: '2026-12-18T15:30:00.000Z',
  memo: 'Danke für die Hilfe beim Umzug am Wochenende, ohne Dich hätten wir die Kisten nie die Treppe hinauf bekommen. Mehr auf https://gradido.net',
  decay: {
    decay: '-0.5',
    start: '2026-11-18T15:30:00.000Z',
    end: '2026-12-18T15:30:00.000Z',
    duration: 2_592_000,
  },
})
const FROM_ELSEWHERE = booking(6, { linkedUser: PETER, amount: '50', viaThankYouCard: true })
const BY_CARD = booking(5, { typeId: 'SEND', amount: '-4.5', thankYouCardLabel: 'Bäckerei' })
const BY_LINK = booking(4, { linkId: 3 })
const BY_GREETING = booking(3, {
  linkId: 2,
  greeting: { motif: null, line: 'Danke!', hasPicture: false },
})
const CREATED = booking(2, {
  typeId: 'CREATION',
  amount: '1000',
  balance: '1000',
  previousBalance: '0',
  balanceDate: '2021-06-01T12:00:00.000Z',
  memo: 'Gartenarbeit im Mai',
  linkedUser: COMMUNITY,
  decay: {
    decay: '-2.1',
    start: DECAY_START,
    end: '2021-06-01T12:00:00.000Z',
    duration: 1_620_000,
  },
})
const FIRST = booking(1, {
  amount: '5',
  balance: '5',
  previousBalance: '0',
  balanceDate: '2021-05-01T12:00:00.000Z',
  memo: 'Willkommen',
})
const BOOKINGS = [SENT, FROM_ELSEWHERE, BY_CARD, BY_LINK, BY_GREETING, CREATED, FIRST]

type Row = ReturnType<typeof booking>
// the answer of `transactionList`, the decay row in front where it is the whole account's first page
function list(rows: Row[], count = rows.length, decayRow = true) {
  return {
    balance: {
      __typename: 'Balance',
      balance: '99.7',
      balanceGDT: 12.5,
      count,
      linkCount: 0,
      openLinkCount: 0,
    },
    transactions: decayRow ? [DECAY_ROW, ...rows] : rows,
  }
}

const card = (page: Page, id: number) =>
  page.locator('.test-list-group-item', { has: page.locator(`#transaction-${id}`) })
const decayRow = (page: Page) => page.locator('.transaction-slot-decay')
const opened = (page: Page, id: number) => card(page, id).locator('.decay-information-box')

// Beside the old wallet's list stand the contacts (steps 14 and 18), and the heart of a favourite
// beside a name (18): the rows are compared as wide as the old list is, without the heart.
async function listPicture(
  page: Page,
  row: Locator,
  info: TestInfo,
  name: string,
  mask: Locator[] = [],
) {
  await page.addStyleTag({
    content:
      '.gdd-transaction-list { max-width: 704px } .favorite-heart { display: none !important }',
  })
  await sameElementPicture(row, info, name, mask)
}

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-12-20T10:00:00Z') }))

test('shows the bookings, each with its counterparty, kind and memo', async ({
  page,
  graphql,
}, info) => {
  await enterWallet(page, graphql, 'transactions', { transactionList: list(BOOKINGS) })
  await expect(card(page, 7)).toContainText('mona')
  await expect(card(page, 7)).toContainText(text('decay.types.send'))
  await expect(card(page, 7).getByTestId('transaction-amount')).toContainText('20,00')
  await expect(card(page, 6).getByTestId('transaction-community')).toHaveText('Gradido Akademie')
  await expect(card(page, 6).getByTestId('transaction-via-card')).toContainText(text('via_card'))
  await expect(card(page, 5).getByTestId('transaction-via-card')).toContainText('Bäckerei')
  await expect(card(page, 4)).toContainText(text('via_link'))
  await expect(card(page, 3).getByTestId('via-greeting')).toContainText(text('via_greeting'))
  await expect(card(page, 2)).toContainText('Gradido Entwicklung')
  await expect(card(page, 2)).toContainText(text('decay.types.creation'))
  await expect(decayRow(page)).toContainText(text('decay.decay_since_last_transaction'))
  for (const id of [7, 6, 5, 2]) {
    await listPicture(page, card(page, id), info, `transactions-row-${id}`)
  }
  await listPicture(page, decayRow(page), info, 'transactions-decay-row')
})

test('opens a booking on its decay, in each of its three forms', async ({
  page,
  graphql,
}, info) => {
  // the old wallet says that a transfer received was seen; the Mithril wallet will with the chat (step 15)
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list(BOOKINGS),
    markTransferSeen: true,
  })
  const memo = card(page, 7).getByTestId('transaction-memo')
  await expect(memo).toHaveCSS('white-space', 'nowrap')
  await card(page, 7).click()
  await expect(memo).toHaveCSS('white-space', 'normal')
  await expect(memo.getByRole('link')).toHaveAttribute('href', 'https://gradido.net')
  await expect(opened(page, 7)).toContainText(text('decay.calculation_decay'))
  await expect(opened(page, 7)).toContainText(text('decay.old_balance'))
  await expect(opened(page, 7)).toContainText(text('decay.past_time'))
  // The opened part alone: on a phone the opened row reaches under the bar at the window's foot.
  // The time passed is said in other words (the next test).
  await listPicture(page, opened(page, 7), info, 'transactions-opened-long', [
    opened(page, 7).locator('.duration-row .col'),
  ])
  await card(page, 2).click()
  await expect(opened(page, 2)).toContainText(text('decay.Starting_block_decay'))
  await expect(opened(page, 2)).toContainText('19 Tage')
  await listPicture(page, opened(page, 2), info, 'transactions-opened-startblock')
  await card(page, 1).click()
  await expect(opened(page, 1)).toContainText(text('decay.before_startblock_transaction'))
  await card(page, 7).click()
  await expect(memo).toHaveCSS('white-space', 'nowrap')
})

test('shows the picture of a greeting or a transfer above the memo, once opened', async ({
  page,
  graphql,
}, info) => {
  const WITH_MOTIF = booking(11, {
    linkId: 21,
    greeting: { motif: 'bouquet', line: 'Danke!', hasPicture: false },
  })
  const GREETING_PHOTO = booking(12, {
    linkId: 22,
    greeting: { motif: null, line: 'Danke!', hasPicture: true },
  })
  const TRANSFER_PHOTO = booking(13, {
    typeId: 'SEND',
    amount: '-10',
    picture: { motif: null, hasPicture: true },
  })
  await enterWallet(page, graphql, 'transactions', {
    transactionList: list([WITH_MOTIF, GREETING_PHOTO, TRANSFER_PHOTO]),
    thankYouGreetingPicture: FACE,
    transactionPicture: KEPT_FACE,
    // the old wallet says that a transfer received was seen; the Mithril wallet will with the chat (step 15)
    markTransferSeen: true,
  })
  const picture = (id: number) => card(page, id).getByTestId('transaction-picture')
  await expect(card(page, 11)).toBeVisible()
  await expect(page.getByTestId('transaction-picture')).toHaveCount(0)

  await card(page, 11).click()
  await expect(
    picture(11).getByRole('img', { name: text('thank-you-greeting.motif.bouquet') }),
  ).toBeVisible()
  await listPicture(
    page,
    card(page, 11).getByTestId('transaction-memo'),
    info,
    'transactions-greeting-motif',
  )

  // a greeting's photo by the id of its link, a transfer's by the id of the booking
  await card(page, 12).click()
  await expect(
    picture(12).getByRole('img', { name: text('thank-you-greeting.photo-of', { name: 'mona' }) }),
  ).toHaveAttribute('src', `data:image/jpeg;base64,${FACE}`)
  expect(graphql.sentFor('thankYouGreetingPicture')[0].variables).toEqual({ linkId: 22 })
  await card(page, 13).click()
  await expect(
    picture(13).getByRole('img', { name: text('thank-you-greeting.photo-of', { name: 'bibi' }) }),
  ).toHaveAttribute('src', `data:image/jpeg;base64,${KEPT_FACE}`)
  expect(graphql.sentFor('transactionPicture')[0].variables).toEqual({ transactionId: 13 })
})

test('opens and shuts a booking from the keys', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet opens a booking by a click only')
  await enterWallet(page, graphql, 'transactions', { transactionList: list(BOOKINGS) })
  const arrow = card(page, 7).getByRole('button', { name: text('decay.calculation_decay') })
  await arrow.focus()
  await page.keyboard.press('Enter')
  await expect(arrow).toHaveAttribute('aria-expanded', 'true')
  await expect(opened(page, 7)).toBeVisible()
  await page.keyboard.press(' ')
  await expect(arrow).toHaveAttribute('aria-expanded', 'false')
  // a click on the arrow opens it once, not again through the row around it
  await arrow.click()
  await expect(arrow).toHaveAttribute('aria-expanded', 'true')
})

test('says what decayed since the last booking', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'transactions', { transactionList: list(BOOKINGS) })
  await decayRow(page).click()
  await expect(decayRow(page)).toContainText(text('decay.calculation_decay'))
  await expect(decayRow(page)).toContainText('99,70')
  await listPicture(page, decayRow(page), info, 'transactions-decay-opened')
})

test('names the time passed in the language of the member', async ({ page, graphql }, info) => {
  await enterWallet(
    page,
    graphql,
    'transactions',
    { transactionList: list(BOOKINGS) },
    bibi({ language: 'en' }),
  )
  await card(page, 7).click()
  // the old wallet's date-fns says "about", and has five languages; the Mithril wallet the unit
  // of Intl, in all ten
  await expect(opened(page, 7).locator('.duration-row .col')).toHaveText(
    info.project.name.startsWith('old') ? 'about 1 month' : '1 month',
  )
})

test('turns the pages', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'transactions', {
    transactionList: ({ currentPage }: { currentPage: number }) =>
      currentPage === 2 ? list([FIRST], 26, false) : list([SENT], 26),
  })
  await expect(card(page, 7)).toBeVisible()
  await page.getByRole('menuitem', { name: '2' }).click()
  await expect(card(page, 1)).toBeVisible()
  await expect(card(page, 7)).toHaveCount(0)
  await expect(decayRow(page)).toHaveCount(0)
})

test.describe('narrowed to one member', () => {
  const narrowed = (counterparty: unknown) =>
    counterparty ? list([SENT, BY_CARD], 2, false) : list(BOOKINGS)
  const mark = (page: Page) => page.getByTestId('transactions-filter')

  test('says with whom and how many, and leads back to all', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `transactions?with=${MONA.gradidoID}&community=${HOME}`, {
      transactionList: ({ counterparty }: { counterparty: unknown }) => narrowed(counterparty),
    })
    // the plural of the two forms
    await expect(mark(page)).toHaveText(
      text('transaction.onlyWith', { n: 2, name: 'mona' }).split(' | ')[1],
    )
    await expect(card(page, 6)).toHaveCount(0)
    expect(graphql.sentFor('transactionList').at(-1)?.variables.counterparty).toEqual({
      gradidoID: MONA.gradidoID,
      communityUuid: HOME,
    })
    await page.getByTestId('transactions-filter-clear').click()
    await expect(card(page, 6)).toBeVisible()
    await expect(mark(page)).toHaveCount(0)
  })

  test('narrows nothing where the address names nobody by a uuid', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet asks with what the address says')
    await enterWallet(page, graphql, 'transactions?with=not-a-uuid', {
      transactionList: ({ counterparty }: { counterparty: unknown }) => narrowed(counterparty),
    })
    await expect(card(page, 6)).toBeVisible()
    await expect(mark(page)).toHaveCount(0)
    expect(graphql.sentFor('transactionList').at(-1)?.variables.counterparty).toBeNull()
  })

  test('says that there is none with this member', async ({ page, graphql }) => {
    await enterWallet(page, graphql, `transactions?with=${PETER.gradidoID}`, {
      transactionList: list([], 0, false),
    })
    await expect(page.getByText(text('transaction.noneWithMember'))).toBeVisible()
    await expect(mark(page)).toContainText(text('transaction.onlyWithSomeone'))
  })
})

test('says that there are no bookings yet', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'transactions', { transactionList: list([], 0, false) })
  await expect(page.getByText(text('transaction.nullTransactions'))).toBeVisible()
})

test('says where the list could not be asked for, and asks again', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet says so with no way to ask again')
  let failed = false
  await enterWallet(page, graphql, 'transactions', {
    transactionList: () => {
      if (failed) {
        return list(BOOKINGS)
      }
      failed = true
      return new Failure('down')
    },
  })
  await expect(page.getByText(text('wait.failed'))).toBeVisible()
  // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
  await page.clock.fastForward(1000)
  await page.getByRole('button', { name: text('wait.retry') }).click()
  await expect(card(page, 7)).toBeVisible()
})

test.describe('GDT', () => {
  const entry = (id: number, more: Record<string, unknown>) => ({
    id,
    amount: 100,
    date: '2026-11-03T08:00:00.000Z',
    comment: 'Förderbeitrag',
    gdtEntryType: 'FORM',
    factor: 20,
    gdt: 2000,
    ...more,
  })
  const ENTRIES = [
    entry(3, {}),
    entry(2, { gdtEntryType: 'ELOPAGE_PUBLISHER', amount: 5, gdt: 5 }),
    entry(1, { gdtEntryType: 'GLOBAL_MODIFICATOR', amount: 2000, factor: 0.1, gdt: 200 }),
  ]
  const gdt = (entries: ReturnType<typeof entry>[], count = entries.length) => ({
    listGDTEntries: { status: 'ok', count, gdtEntries: entries, gdtSum: 2205, timeUsed: 0 },
  })
  const rows = (page: Page) => page.locator('.gdt-transaction-list .list-group.app-box-shadow')

  test('shows the entries, each opening on its calculation', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, 'gdt', gdt(ENTRIES))
    await expect(rows(page)).toHaveCount(3)
    await expect(rows(page).nth(0)).toContainText('Förderbeitrag')
    await expect(rows(page).nth(1)).toContainText(text('gdt.recruited-member'))
    await expect(rows(page).nth(2)).toContainText(text('gdt.gdt-received'))
    await sameElementPicture(rows(page).nth(0), info, 'gdt-row')
    await rows(page).nth(0).click()
    await expect(rows(page).nth(0)).toContainText('100,00 € * 20 GDT / € = 2.000,00 GDT')
    await sameElementPicture(rows(page).nth(0), info, 'gdt-row-opened')
    await rows(page).nth(2).click()
    await expect(rows(page).nth(2)).toContainText('2.000,00 GDT * 10 % = 200,00 GDT')
  })

  test('says the factor in the language of the member', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet says "pro" in every language')
    await enterWallet(
      page,
      graphql,
      'gdt',
      gdt([entry(1, { factor: 2.5, gdt: 250 })]),
      bibi({ language: 'en' }),
    )
    await rows(page).nth(0).click()
    await expect(rows(page).nth(0)).toContainText('2.5 GDT per €')
  })

  test('leads to the funding where there are none', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'gdt', gdt([]))
    await expect(page.getByText(text('gdt.no-transactions'))).toBeVisible()
    await expect(page.locator('a.gdt-funding')).toHaveAttribute(
      'href',
      'https://gradido.net/de/memberships/',
    )
  })

  test('turns the pages', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'gdt', {
      listGDTEntries: ({ currentPage }: { currentPage: number }) =>
        gdt(currentPage === 2 ? [entry(9, { comment: 'Zweite Seite' })] : ENTRIES, 26)
          .listGDTEntries,
    })
    await expect(rows(page)).toHaveCount(3)
    await page.getByRole('menuitem', { name: '2' }).click()
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toContainText('Zweite Seite')
  })
})
