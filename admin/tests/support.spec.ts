// AI-GENERATED — not an architecture reference
import type { Page } from '@playwright/test'
import de from '../src/locales/de.json' with { type: 'json' }
import { groups } from './fixtures/contributions'
import { attachLink, FILE, linkField, OTHER_FILE } from './fixtures/fileLinks'
import { type Answer, expect, Failure, settled, test } from './fixtures/graphql'
import { CHOSEN, pasteChosen, picture, SENT_PICTURE, SERVED_PICTURE } from './fixtures/pictures'
import { moderator, signedInAnswers, signIn } from './fixtures/signIn'
import { listedTicket, supportMember, ticketList, ticketMessage } from './fixtures/supportTickets'

// The support page (Support-Anfragen K2).
const KEPT = 'gradido-admin-last-search'
const REMARK = {
  remark: 'Gärtnert seit Jahren',
  updatedAt: '2026-11-01T10:00:00.000Z',
  updatedByName: 'Peter',
}

const tickets = [
  // the member had the last word
  listedTicket(1, 1, {
    creationGroupTag: 'garten',
    creationGroupName: 'Garten',
    lastMessageType: 'DIALOG',
    lastMessageByModerator: false,
  }),
  // a question back
  listedTicket(2, 2, {
    status: 'IN_PROGRESS',
    lastMessageType: 'DIALOG',
    lastMessageByModerator: true,
  }),
  // the moderation had the last word
  listedTicket(3, 3, { lastMessageType: 'DIALOG', lastMessageByModerator: true }),
  // nobody wrote yet
  listedTicket(4, 4),
  // a deleted member's
  listedTicket(5, 5, { user: null, userEmail: null }),
]
// the moderator's own request
const own = listedTicket(6, 6, { user: supportMember(6, { gradidoID: moderator.gradidoID }) })

const closed = [
  listedTicket(7, 7, {
    status: 'CLOSED',
    closedAt: '2026-11-13T12:00:00.000Z',
    closedBy: 7,
    closedByUserName: 'First7 Last7',
  }),
  listedTicket(8, 8, {
    status: 'CLOSED',
    closedAt: '2026-11-13T12:00:00.000Z',
    closedBy: 99,
    closedByUserName: 'Peter Lustig',
  }),
]
const deleted = [
  listedTicket(9, 9, {
    status: 'DELETED',
    closedAt: '2026-11-13T13:00:00.000Z',
    closedBy: 99,
    closedByUserName: 'Peter Lustig',
  }),
]

const byTab: Answer = ({ statuses }: { statuses: string[] }) =>
  statuses.join() === 'CLOSED'
    ? ticketList(closed)
    : statuses.join() === 'DELETED'
      ? ticketList(deleted)
      : statuses.length === 4
        ? ticketList([...tickets, own, ...closed, ...deleted])
        : ticketList([...tickets, own], 30)

// the two halves of the open tab (K3): the badges show their sum
const OPEN = {
  forModeration: 5,
  forMember: 1,
  onResubmission: 0,
  elsewhere: 0,
  elsewhereOnResubmission: 0,
  off: false,
}

test.beforeEach(async ({ graphql }) => {
  graphql.answer({
    ...signedInAnswers(),
    adminListSupportTickets: byTab,
    adminCountOpenSupportTickets: OPEN,
    // the member line asks which members are the moderator's contacts (the bubble)
    contactRefs: [],
    userRemark: REMARK,
    adminListSupportTicketMessages: [],
    // the groups of the filter and of handing a request on (K4)
    creationGroups: groups,
    // the switch of new requests (K5), on as it comes
    supportTicketsMenu: { active: true },
  })
})

const rows = (page: Page) =>
  page.locator('.support-tickets-table > table > tbody > tr[class^="table-"]')
const row = (page: Page, index: number) => rows(page).nth(index)
const heads = (page: Page) => page.locator('.support-tickets-table > table > thead th')
const details = (page: Page, index: number) =>
  row(page, index).getByRole('button', { name: /^Details/ })
const card = (page: Page) => page.locator('.row-details-card')
const tab = (page: Page, name: string) => page.getByRole('tab', { name })
const asked = (graphql: { sentFor: (field: string) => { variables: object }[] }, field: string) =>
  graphql.sentFor(field).map((sent) => sent.variables)
// The page's lists, and apart from them the counts of the open tab while another one is shown: the
// list's count, for a page of one.
const listQuestions = (graphql: { sentFor: (field: string) => { variables: object }[] }) =>
  asked(graphql, 'adminListSupportTickets') as Record<string, unknown>[]
const listAsked = (graphql: { sentFor: (field: string) => { variables: object }[] }) =>
  listQuestions(graphql).filter((sent) => sent.pageSize !== 1)
const openCounted = (graphql: { sentFor: (field: string) => { variables: object }[] }) =>
  listQuestions(graphql).filter((sent) => sent.pageSize === 1)
// the number at "Offen", and the one at "Support" in the menu
const openNumber = (page: Page) => tab(page, de.support.tab.open).locator('.tab-badge')
const menuBadge = (page: Page) =>
  page.locator('nav.navbar').getByRole('link', { name: de.navbar.support }).locator('.badge')
const open = async (page: Page) => {
  await signIn(page, '/support')
  await expect(rows(page)).toHaveCount(6)
}

test('stands in the menu behind the creation, and lists the open requests', async ({
  page,
  graphql,
}) => {
  await open(page)

  // the page's name, the menu's word
  await expect(page.getByRole('heading', { name: de.navbar.support, exact: true })).toBeVisible()
  await expect(page.locator('li.bg-color-creation + li')).toHaveText(`${de.navbar.support} 6`)
  await expect(
    page.locator('nav.navbar').getByRole('link', { name: de.navbar.support }),
  ).toHaveClass(/\bactive\b/)
  expect(asked(graphql, 'adminListSupportTickets')).toEqual([
    {
      statuses: ['OPEN', 'IN_PROGRESS'],
      currentPage: 1,
      pageSize: 25,
      query: '',
      creationGroup: '*handled',
      hideResubmission: true,
    },
  ])
  await expect(heads(page)).toHaveText([
    de.delete,
    '',
    de.name,
    de.support.request,
    de.support.sent,
    de.details,
    de.support.close,
  ])
  await expect(row(page, 0)).toHaveClass(/table-primary/)
  await expect(row(page, 0).locator('td').nth(2)).toContainText('First1 Last1')
  await expect(row(page, 0).locator('td').nth(2)).toContainText('member1')
  await expect(row(page, 0).locator('td').nth(3)).toContainText('Garten')
  await expect(row(page, 0).getByTestId('listed-words')).toHaveText('Words of request 1')
  await expect(row(page, 0).locator('td').nth(4)).toHaveText('13.11.2026')
  await expect(row(page, 1).locator('td').nth(3)).toContainText(de.contribution.noGroup)
})

test('tells by the details button who is to answer, and opens neither the own request nor one without a member', async ({
  page,
}) => {
  await open(page)

  await expect(details(page, 0)).toHaveAttribute(
    'title',
    `${de.details} – ${de.contribution.detailsState.answer}`,
  )
  await expect(details(page, 1)).toHaveAttribute(
    'title',
    `${de.details} – ${de.contribution.detailsState.question}`,
  )
  await expect(details(page, 2)).toHaveAttribute(
    'title',
    `${de.details} – ${de.contribution.detailsState.conversation}`,
  )
  await expect(details(page, 3)).toHaveAttribute('title', de.details)
  // a deleted member's: it does not open, but it can be deleted and closed (K3) and handed on by
  // its group (K4); no member, no magnifier (K4)
  await expect(row(page, 4).getByRole('button')).toHaveText(['', de.contribution.noGroup, ''])
  await expect(row(page, 4).getByRole('button', { name: de.delete })).toBeVisible()
  await expect(row(page, 4).getByRole('button', { name: de.support.close })).toBeVisible()
  // the moderator's own: on it they are the member (SUA-018) -- no button that acts on the
  // request; the magnifier only searches (K4)
  await expect(row(page, 5).locator('td').nth(2)).toContainText('First6 Last6')
  await expect(row(page, 5).getByRole('button')).toHaveCount(1)
  await expect(row(page, 5).getByRole('button')).toHaveAttribute('title', de.support.searchMember)
})

test('shows the closed, the deleted and all requests with their columns, colours and who closed', async ({
  page,
  graphql,
}) => {
  await open(page)

  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  expect(asked(graphql, 'adminListSupportTickets').at(-1)).toEqual({
    statuses: ['CLOSED'],
    currentPage: 1,
    pageSize: 25,
    query: '',
    creationGroup: '*handled',
    hideResubmission: false,
  })
  await expect(heads(page)).toHaveText([
    '',
    de.name,
    de.support.request,
    de.support.sent,
    de.support.closedAt,
    de.details,
  ])
  await expect(row(page, 0)).toHaveClass(/table-success/)
  await expect(row(page, 0).locator('td').nth(2)).toContainText(de.support.closedByMember)
  await expect(row(page, 1).locator('td').nth(2)).toContainText('Geschlossen von Peter Lustig')
  await expect(row(page, 1).locator('td').nth(4)).toHaveText('13.11.2026')

  await tab(page, de.support.tab.deleted).click()
  await expect(rows(page)).toHaveCount(1)
  await expect(row(page, 0)).toHaveClass(/table-danger/)
  await expect(row(page, 0).locator('td').nth(2)).toContainText('Gelöscht von Peter Lustig')

  await tab(page, de.support.tab.all).click()
  await expect(rows(page)).toHaveCount(9)
  await expect(heads(page)).toHaveText([
    de.status,
    '',
    de.name,
    de.support.request,
    de.support.sent,
    de.support.closedAt,
    de.details,
  ])
})

test('keeps the tab for the moderator on this device', async ({ page, graphql }) => {
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)

  const kept = await page.evaluate((key) => localStorage.getItem(key), KEPT)
  expect(JSON.parse(kept ?? '{}')[moderator.gradidoID]).toEqual({ '/support#tab': 1 })
  await settled(page)
  // the tab changed without a count of the open one
  expect(openCounted(graphql)).toEqual([])
  await page.reload()
  await expect(tab(page, de.support.tab.closed)).toHaveAttribute('aria-selected', 'true')
  await expect(rows(page)).toHaveCount(2)
  expect(listAsked(graphql).at(-1)).toEqual({
    statuses: ['CLOSED'],
    currentPage: 1,
    pageSize: 25,
    query: '',
    creationGroup: '*handled',
    hideResubmission: false,
  })
  // opened beside the open tab: its number counted apart, once
  await expect(openNumber(page)).toHaveText('30')
  expect(openCounted(graphql)).toHaveLength(1)
})

test('opens a request with its member, the remark and the whole thread, to read', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTicketMessages: [
      ticketMessage(1, { message: 'Wie **schöpfe** ich?' }),
      ticketMessage(2, {
        message: 'Am Handy?',
        userAlias: moderator.alias,
        userId: 99,
        userGradidoID: moderator.gradidoID,
        isModerator: true,
      }),
      ticketMessage(3, {
        message: 'Rückruf vereinbart',
        type: 'MODERATOR',
        userAlias: moderator.alias,
        userId: 99,
        userGradidoID: moderator.gradidoID,
        isModerator: true,
      }),
    ],
  })
  await open(page)
  await details(page, 0).click()
  const bubbles = card(page).locator('.message-bubble')
  await expect(bubbles).toHaveCount(3)

  // one question for the thread and the remark
  expect(asked(graphql, 'adminListSupportTicketMessages')).toEqual([
    { supportTicketId: 1, userId: 1 },
  ])
  await expect(details(page, 0)).toHaveAttribute('title', de.hide_details)
  await expect(details(page, 0)).toHaveAttribute('aria-expanded', 'true')
  const member = card(page).locator('.list-group-item').first()
  await expect(member.getByRole('link', { name: 'First1 Last1' })).toHaveAttribute(
    'href',
    '/admin/user?search=member1%40example.org',
  )
  await expect(member.getByRole('link', { name: 'member1@example.org' })).toHaveAttribute(
    'href',
    'mailto:member1@example.org',
  )
  await expect(page.getByTestId('member-remark')).toHaveText(`Bemerkung: ${REMARK.remark}`)
  await expect(card(page).locator('.list-group-item').nth(2)).toHaveText(
    'Anfrage Nr. 1, Registriert: 15.1.2026, Gesendet: 13.11.2026',
  )

  await expect(bubbles.nth(0)).toHaveClass(/is-user/)
  await expect(bubbles.nth(0).locator('strong')).toHaveText('schöpfe')
  await expect(bubbles.nth(1)).toHaveClass(/is-moderator/)
  await expect(bubbles.nth(2)).toHaveClass(/is-note/)
  // and below the thread the form to answer (K3)
  await expect(card(page).getByRole('tab')).toHaveText([de.moderator.message, de.moderator.notice])

  await details(page, 0).click()
  await expect(card(page)).toHaveCount(0)
})

test('shows a link to files as a card, in the request, its thread and a note', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([listedTicket(1, 1, { text: `Mein Bild:\n${FILE}` })]),
    adminListSupportTicketMessages: [
      ticketMessage(1, { message: `Und hier: ${FILE}` }),
      ticketMessage(2, { message: FILE, type: 'MODERATOR', userId: 99, isModerator: true }),
    ],
  })
  await signIn(page, '/support')
  const cards = page.getByTestId('file-card')
  await expect(cards).toHaveCount(1)
  await expect(page.getByTestId('listed-words')).toContainText('Mein Bild:')
  await details(page, 0).click()
  await expect(cards).toHaveCount(3)
  for (const card of await cards.all()) {
    await expect(card).toHaveAttribute('href', FILE)
    await expect(card).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(card).toContainText('Datei bei SwissTransfer')
  }
})

test('keeps the card of a request of nothing but a link readable in a narrow table', async ({
  page,
  graphql,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  const user = supportMember(1, { firstName: 'Maximiliane', lastName: 'Hohenzollern-Sigmaringen' })
  graphql.answer({
    adminListSupportTickets: ticketList([listedTicket(1, 1, { text: FILE, user })]),
  })
  await signIn(page, '/support')
  const box = await page.getByTestId('file-card').boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(190)
})

test('signs a request with a picture, and shows its pictures once it is opened, one large', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([listedTicket(1, 1, { image: picture(1) })]),
    adminListSupportTicketMessages: [
      ticketMessage(1, { message: '', image: picture(2) }),
      ticketMessage(2, { type: 'MODERATOR', userId: 99, isModerator: true, image: picture(3) }),
    ],
    adminSupportTicketImage: ({ imageUuid }: { imageUuid: string }) =>
      imageUuid === picture(3).imageUuid ? null : SERVED_PICTURE,
  })
  await signIn(page, '/support')
  await expect(page.getByTestId('listed-picture-sign')).toHaveText(de.picture.word)
  // a folded request asks for no picture
  await settled(page)
  expect(asked(graphql, 'adminSupportTicketImage')).toEqual([])

  await details(page, 0).click()
  await expect(page.getByTestId('listed-picture-sign')).toHaveCount(0)
  const pictures = page.getByTestId('message-picture')
  await expect(pictures).toHaveCount(3)
  // asked for as it comes into sight
  await pictures.last().scrollIntoViewIfNeeded()
  await expect(page.getByTestId('message-picture-missing')).toHaveText(de.picture.missing)
  await expect(pictures).toHaveCount(2)
  for (const shown of await pictures.all()) {
    await shown.scrollIntoViewIfNeeded()
    await expect(shown.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  }
  // a picture without words, and no empty line for them
  await expect(card(page).getByTestId('user-message')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)

  await pictures.first().click()
  const large = page.getByRole('dialog', { name: de.picture.of.replace('{name}', 'member1') })
  await expect(large.getByTestId('message-picture-large')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(large).toHaveCount(0)
  expect(asked(graphql, 'adminSupportTicketImage')).toHaveLength(3)
})

test('offers a file through SwissTransfer under an answer and under a note', async ({ page }) => {
  await open(page)
  await details(page, 0).click()
  for (const tab of [de.moderator.message, de.moderator.notice]) {
    const picked = card(page).getByRole('tab', { name: tab })
    await picked.click()
    // drawn: until then the pane before it is the active one
    await expect(picked).toHaveAttribute('aria-selected', 'true')
    await card(page).locator('.tab-pane.active').getByTestId('attach-file').click()
    const hint = page.getByRole('dialog', { name: de.fileTransfer.title })
    await expect(hint).toBeVisible()
    await expect(hint.locator('li')).toHaveText([
      de.fileTransfer.step1,
      de.fileTransfer.step2,
      de.fileTransfer.step3,
    ])
    await expect(hint.getByTestId('file-hint-open')).toHaveAttribute(
      'href',
      'https://www.swisstransfer.com/',
    )
    await page.keyboard.press('Escape')
    await expect(hint).toHaveCount(0)
    // and the field its last step names
    await expect(linkField(card(page).locator('.tab-pane.active'))).toBeVisible()
  }
})

test('lists and opens a member without an address in force', async ({ page, graphql }) => {
  graphql.answer({ adminListSupportTickets: ticketList([listedTicket(1, 1, { userEmail: null })]) })
  await signIn(page, '/support')
  await expect(rows(page)).toHaveCount(1)
  await details(page, 0).click()

  const member = card(page).locator('.list-group-item').first()
  // the search looks for the username, and there is no address to write to
  await expect(member.getByRole('link', { name: 'First1 Last1' })).toHaveAttribute(
    'href',
    '/admin/user?search=member1',
  )
  await expect(member.locator('a[href^="mailto:"]')).toHaveCount(0)
  await expect(member).not.toContainText('@')
})

test('says in words when the list cannot be loaded, and when a request is out of reach', async ({
  page,
  graphql,
}) => {
  await open(page)
  graphql.answer({ adminListSupportTicketMessages: new Failure('SUPPORT_TICKET_NOT_FOUND') })
  await details(page, 0).click()
  await expect(page.getByRole('alert')).toContainText(de.support.notFound)

  graphql.answer({ adminListSupportTickets: new Failure('Too many support requests read at once') })
  await tab(page, de.support.tab.closed).click()
  await expect(page.getByRole('alert').filter({ hasText: de.support.loadFailed })).toBeVisible()
})

test('shows a long request in six lines until its row is opened', async ({ page, graphql }) => {
  graphql.answer({
    adminListSupportTickets: ticketList([
      listedTicket(1, 1, { text: 'Lange Anfrage '.repeat(357) }),
      // the own request does not open: its words stand in full
      listedTicket(6, 6, {
        text: 'Eigene lange Anfrage '.repeat(238),
        user: supportMember(6, { gradidoID: moderator.gradidoID }),
      }),
    ]),
  })
  await signIn(page, '/support')
  const words = row(page, 0).getByTestId('listed-words')
  await expect(row(page, 1).getByTestId('listed-words')).toHaveCSS('-webkit-line-clamp', 'none')

  await expect(words).toHaveCSS('-webkit-line-clamp', '6')
  await details(page, 0).click()
  await expect(words).toHaveCSS('-webkit-line-clamp', 'none')
})

test('asks for the next page', async ({ page, graphql }) => {
  await open(page)
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()

  await expect
    .poll(() => asked(graphql, 'adminListSupportTickets').at(-1))
    .toEqual({
      statuses: ['OPEN', 'IN_PROGRESS'],
      currentPage: 2,
      pageSize: 25,
      query: '',
      creationGroup: '*handled',
      hideResubmission: true,
    })
})

test('stays on its page when the next one fails to come', async ({ page, graphql }) => {
  await open(page)
  graphql.answer({ adminListSupportTickets: new Failure('Too many support requests read at once') })
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()

  await expect(page.getByRole('alert').filter({ hasText: de.support.loadFailed })).toBeVisible()
  await expect(rows(page)).toHaveCount(6)
  await expect(page.getByRole('menuitem', { name: 'Go to page 1' })).toHaveAttribute(
    'tabindex',
    '0',
  )
  await expect(page.getByRole('menuitem', { name: 'Go to page 2' })).toHaveAttribute(
    'tabindex',
    '-1',
  )
})

test('offers no page of the tab before while the next tab loads', async ({ page, graphql }) => {
  await open(page)
  await expect(page.getByRole('menuitem', { name: 'Go to page 2' })).toBeVisible()
  // the closed tab's answer is held back until the pager has been looked at
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    adminListSupportTickets: async () => {
      await held
      return ticketList(closed)
    },
  })
  await tab(page, de.support.tab.closed).click()

  await expect(page.getByRole('menuitem', { name: 'Go to page 2' })).toHaveCount(0)
  release()
  await expect(rows(page)).toHaveCount(2)
})

// K6: a refused count takes the support away only where it is the question last asked, as only
// the last answer sets the badges. The start page asks, the support page asks again and is told,
// and the start page's refusal arrives after that.
test('lets a refusal of an earlier count, arriving late, take nothing away', async ({
  page,
  graphql,
}) => {
  const withTick = { ...moderator, role: 'MODERATOR', handlesSupportTickets: true }
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  let asks = 0
  let refused = false
  graphql.answer({
    ...signedInAnswers(withTick),
    // the start page's lines of the creation
    waitingForModeration: { contributionCount: 0 },
    waitingForMember: { contributionCount: 0 },
    allOpen: { contributionCount: 0 },
    everythingOpen: { contributionCount: 0 },
    adminCountOpenSupportTickets: async () => {
      asks += 1
      if (asks > 1) {
        return OPEN
      }
      await held
      refused = true
      return new Failure('401 Unauthorized')
    },
  })
  const supportLink = page.locator('nav.navbar').getByRole('link', { name: de.navbar.support })
  await signIn(page, '/', withTick)
  await expect(page.getByText(de.dashboard.welcome)).toBeVisible()
  await expect.poll(() => asks).toBe(1)
  await supportLink.click()
  await expect(rows(page)).toHaveCount(6)
  await expect(supportLink.locator('.badge')).toHaveText('6')

  release()
  await expect.poll(() => refused).toBe(true)
  // Taking nothing away shows nothing: give a wrong taking-away the time to show.
  await settled(page)
  await expect(supportLink).toBeVisible()
  await expect(supportLink.locator('.badge')).toHaveText('6')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 1200 } })

  test('shows each request as a card with its button', async ({ page }) => {
    await open(page)

    const first = row(page, 0)
    await expect(first.locator('td')).toHaveCount(3)
    await expect(first.locator('.phone-head')).toContainText('First1 Last1')
    await expect(first.locator('.phone-head')).toContainText('13.11.2026')
    await expect(first.locator('.phone-head')).toContainText('Garten')
    await expect(first.locator('td').nth(1)).toHaveText('Words of request 1')
    // to delete on the left, to open and to close on the right (K3)
    await expect(first.locator('.phone-actions button')).toHaveCount(3)
    await expect(first.locator('.phone-actions button').first()).toHaveAttribute('title', de.delete)
    await expect(first.locator('.phone-actions button').last()).toHaveAttribute(
      'title',
      de.support.close,
    )
    // the moderator's own: no button
    await expect(row(page, 5).locator('.phone-actions button')).toHaveCount(0)
    // the magnifier below the face, as on a contribution's card (K4)
    await expect(first.locator('.phone-head .phone-search button')).toHaveAttribute(
      'title',
      de.support.searchMember,
    )
    // the group to hand it on below the name (K4); the own request shows its group as text
    await expect(first.locator('.phone-head .phone-group .group-select')).toHaveCount(1)
    await expect(row(page, 5).locator('.phone-head .phone-group .group-select')).toHaveCount(0)
    await expect(row(page, 5).locator('.phone-head .phone-group')).toHaveText(
      de.contribution.noGroup,
    )
  })

  test('puts the number at the corner of the open tab, as the creation page does', async ({
    page,
  }) => {
    await open(page)
    const badge = openNumber(page)
    await expect(badge).toHaveText('30')
    await expect(badge).toHaveCSS('position', 'absolute')
    // in the tab's upper right corner, not on a line of its own below the word
    const tabBox = await tab(page, de.support.tab.open).boundingBox()
    const badgeBox = await badge.boundingBox()
    expect(badgeBox && tabBox && badgeBox.y - tabBox.y).toBeLessThan(8)
    expect(
      badgeBox && tabBox && tabBox.x + tabBox.width - (badgeBox.x + badgeBox.width),
    ).toBeLessThan(12)
  })
})

// K3: the moderation answers, notes, closes with the tick and deletes; the count of the open tab.
const field = (page: Page) => card(page).locator('.tab-pane.active textarea')
// A form tab, chosen: Mithril draws the switch at the next frame, so what is typed right after a
// click would still go into the tab before.
const choose = async (page: Page, name: string) => {
  const formTab = card(page).getByRole('tab', { name })
  await formTab.click()
  await expect(formTab).toHaveAttribute('aria-selected', 'true')
}
const button = (page: Page, name: string) => card(page).getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const toast = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text })
const opened = async (page: Page, index = 0) => {
  await open(page)
  await details(page, index).click()
  await expect(field(page)).toBeVisible()
}

test('answers below the thread, and asks for the thread, the list and the count anew', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  await expect(button(page, de.support.answer)).toBeDisabled()
  await field(page).fill('Am **Handy** oben rechts.')
  await button(page, de.support.answer).click()

  await expect(toast(page, de.message.request)).toBeVisible()
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Am **Handy** oben rechts.',
      type: 'DIALOG',
      close: false,
    },
  ])
  await expect(field(page)).toHaveValue('')
  // what the request is now, the server says: its thread, the list and the count, asked anew
  await expect.poll(() => asked(graphql, 'adminListSupportTicketMessages').length).toBe(2)
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)
  await expect.poll(() => asked(graphql, 'adminCountOpenSupportTickets').length).toBe(2)
  expect(asked(graphql, 'adminListSupportTickets').at(-1)).toEqual({
    statuses: ['OPEN', 'IN_PROGRESS'],
    currentPage: 1,
    pageSize: 25,
    query: '',
    creationGroup: '*handled',
    hideResubmission: true,
  })
  // the row stays open where it is still in the list
  await expect(field(page)).toBeVisible()
})

test('answers and closes with the green button, and the row goes where the list no longer has it', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  graphql.answer({ adminListSupportTickets: ticketList([...tickets.slice(1), own], 29) })
  await field(page).fill('Ja, genau so.')
  await button(page, de.support.answerAndClose).click()

  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Ja, genau so.',
      type: 'DIALOG',
      close: true,
    },
  ])
  await expect(rows(page)).toHaveCount(5)
  await expect(card(page)).toHaveCount(0)
})

test('writes a note under its own tab with "Speichern", and offers no answer there', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  await choose(page, de.moderator.notice)
  await expect(card(page).locator('.row.mt-4 button')).toHaveText([de.form.cancel, de.save])
  await field(page).fill('Rückruf vereinbart')
  await button(page, de.save).click()

  await expect(toast(page, de.message.request)).toBeVisible()
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Rückruf vereinbart',
      type: 'MODERATOR',
      close: false,
    },
  ])
})

test('sends a picture with an answer, or alone, and one of its own with a note', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  const pane = card(page).locator('.tab-pane.active')
  const attached = pane.getByTestId('attached-picture')
  await pane.getByTestId('attach-picture').setInputFiles(CHOSEN)
  await expect(attached.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)

  // the answer's stays with the answer, and a note has one of its own, pasted here
  await choose(page, de.moderator.notice)
  await expect(attached).toHaveCount(0)
  await expect(button(page, de.save)).toBeDisabled()
  await pasteChosen(field(page))
  await expect(attached.locator('img')).toBeVisible()
  await field(page).fill('So sieht es bei ihr aus')
  await button(page, de.save).click()
  await expect(attached).toHaveCount(0)

  await choose(page, de.moderator.message)
  await expect(attached).toBeVisible()
  await button(page, de.support.answer).click()
  await expect(attached).toHaveCount(0)
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'So sieht es bei ihr aus',
      type: 'MODERATOR',
      close: false,
      image: SENT_PICTURE,
    },
    { supportTicketId: 1, message: '', type: 'DIALOG', close: false, image: SENT_PICTURE },
  ])
})

test('sends the link to a file under the words of an answer, and one of its own with a note', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  const pane = card(page).locator('.tab-pane.active')
  await field(page).fill('Hier die Anleitung:')
  await attachLink(pane, FILE)
  // Enter after the link sends nothing, and leaves the page and what is typed as they are
  await linkField(pane).press('Enter')
  await settled(page)
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([])

  // the answer's stays with the answer
  await choose(page, de.moderator.notice)
  await expect(button(page, de.save)).toBeDisabled()
  await attachLink(pane, ` ${OTHER_FILE} `)
  await button(page, de.save).click()
  await expect(linkField(pane)).toHaveCount(0)

  await choose(page, de.moderator.message)
  await expect(linkField(pane)).toHaveValue(FILE)
  await button(page, de.support.answer).click()
  await expect(linkField(pane)).toHaveCount(0)
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    { supportTicketId: 1, message: OTHER_FILE, type: 'MODERATOR', close: false },
    {
      supportTicketId: 1,
      message: `Hier die Anleitung:\n${FILE}`,
      type: 'DIALOG',
      close: false,
    },
  ])
})

test('sends nothing with a link that is none, nor with words too long together with their link', async ({
  page,
}) => {
  await opened(page)
  const pane = card(page).locator('.tab-pane.active')
  const answer = button(page, de.support.answer)
  const most = 5000 - FILE.length - 1
  await field(page).fill('a'.repeat(most + 1))
  await expect(answer).toBeEnabled()
  await attachLink(pane, 'swisstransfer.com/d/7f3a')
  await expect(pane.getByTestId('file-link-problem')).toHaveText(de.fileTransfer.notALink)
  await expect(answer).toBeDisabled()

  await linkField(pane).fill(FILE)
  await expect(pane.getByTestId('file-link-problem')).toHaveCount(0)
  await expect(pane.getByTestId('message-too-long')).toHaveText(
    de.support.tooLong.replace('{max}', '5000'),
  )
  await expect(answer).toBeDisabled()
  await field(page).fill('a'.repeat(most))
  await expect(answer).toBeEnabled()
})

test('takes no other picture and no other link while an answer is on its way: they would be lost with it', async ({
  page,
  graphql,
}) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    adminCreateSupportTicketMessage: async () => {
      await held
      return { id: 99 }
    },
  })
  await opened(page)
  const pane = card(page).locator('.tab-pane.active')
  const picker = pane.getByTestId('attach-picture')
  await field(page).fill('Moment, ich schaue nach.')
  await attachLink(pane, FILE)
  await button(page, de.support.answer).click()
  await expect(picker).toBeDisabled()
  await expect(linkField(pane)).toBeDisabled()
  await expect(pane.getByTestId('attach-file')).toBeDisabled()
  release()
  await expect(picker).toBeEnabled()
})

test('says in the large view where a picture could not be read, and asks again', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([listedTicket(1, 1, { image: picture(1) })]),
    adminSupportTicketImage: new Failure('Failed to fetch'),
  })
  await signIn(page, '/support')
  await details(page, 0).click()
  await expect.poll(() => asked(graphql, 'adminSupportTicketImage').length).toBe(1)
  await settled(page)
  await page.getByTestId('message-picture').click()
  const view = page.getByRole('dialog')
  await expect(view).toContainText(de.picture.failed)
  expect(asked(graphql, 'adminSupportTicketImage')).toHaveLength(2)
  graphql.answer({ adminSupportTicketImage: SERVED_PICTURE })
  await view.getByTestId('message-picture-retry').click()
  await expect(view.getByTestId('message-picture-large')).toBeVisible()
})

test('says in the large view where a picture asked for again is not there', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([listedTicket(1, 1, { image: picture(1) })]),
    adminSupportTicketImage: new Failure('Failed to fetch'),
  })
  await signIn(page, '/support')
  await details(page, 0).click()
  await expect.poll(() => asked(graphql, 'adminSupportTicketImage').length).toBe(1)
  await settled(page)
  graphql.answer({ adminSupportTicketImage: null })
  await page.getByTestId('message-picture').click()
  await expect(page.getByRole('dialog')).toContainText(de.picture.missing)
})

test('takes a picture off again, and says why one cannot be opened or was refused', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminCreateSupportTicketMessage: new Failure('CHAT_IMAGE_NOT_ACCEPTED: SIZE'),
  })
  await opened(page)
  const pane = card(page).locator('.tab-pane.active')
  const picker = pane.getByTestId('attach-picture')
  await picker.setInputFiles({ ...CHOSEN, buffer: Buffer.from('no picture') })
  await expect(pane.getByTestId('picture-problem')).toHaveText(de.picture.format)
  await picker.setInputFiles(CHOSEN)
  await expect(pane.getByTestId('picture-problem')).toHaveCount(0)
  await button(page, de.support.answer).click()
  await expect(toast(page, de.picture.notAccepted)).toBeVisible()
  // kept, to be sent again or taken off
  await pane.getByTestId('remove-picture').click()
  await expect(pane.getByTestId('attached-picture')).toHaveCount(0)
  await expect(button(page, de.support.answer)).toBeDisabled()
})

test('sends nothing empty or too long, and says how long a message may be', async ({ page }) => {
  await opened(page)
  const answer = button(page, de.support.answer)
  const andClose = button(page, de.support.answerAndClose)
  await expect(card(page).locator('.row.mt-4 button')).toHaveText([
    de.form.cancel,
    de.support.answer,
    de.support.answerAndClose,
  ])
  await field(page).fill(' \n ')
  await expect(answer).toBeDisabled()
  await expect(andClose).toBeDisabled()
  await field(page).fill('a'.repeat(5001))
  await expect(answer).toBeDisabled()
  await expect(card(page).getByText(de.support.tooLong.replace('{max}', '5000'))).toBeVisible()
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
  // counted as the server counts: an emoji is one character, the blanks around are none
  await field(page).fill(` ${'😊'.repeat(5000)} `)
  await expect(answer).toBeEnabled()
  await expect(andClose).toBeEnabled()
  await expect(card(page).getByText(de.support.tooLong.replace('{max}', '5000'))).toHaveCount(0)
})

test('keeps a draft to each tab: words begun as a note never go to the member', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  await choose(page, de.moderator.notice)
  await field(page).fill('Intern: hat sich selbst geholfen.')
  await choose(page, de.moderator.message)
  await expect(field(page)).toHaveValue('')
  await expect(button(page, de.support.answer)).toBeDisabled()
  await field(page).fill('Schön, dass es klappt!')
  await button(page, de.support.answer).click()

  await expect(toast(page, de.message.request)).toBeVisible()
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Schön, dass es klappt!',
      type: 'DIALOG',
      close: false,
    },
  ])
  // the note's draft is still there, and "Abbrechen" empties only the draft shown
  await choose(page, de.moderator.notice)
  await expect(field(page)).toHaveValue('Intern: hat sich selbst geholfen.')
  await choose(page, de.moderator.message)
  await field(page).fill('Doch nicht')
  await button(page, de.form.cancel).click()
  await choose(page, de.moderator.notice)
  await expect(field(page)).toHaveValue('Intern: hat sich selbst geholfen.')
})

test('keeps words typed while an answer goes', async ({ page, graphql }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    adminCreateSupportTicketMessage: async () => {
      await held
      return { id: 99 }
    },
  })
  await opened(page)
  await field(page).fill('Erster Gedanke')
  await button(page, de.support.answer).click()
  await expect.poll(() => asked(graphql, 'adminCreateSupportTicketMessage').length).toBe(1)
  await field(page).fill('Erster Gedanke, und noch etwas')
  release()

  await expect(toast(page, de.message.request)).toBeVisible()
  await expect(field(page)).toHaveValue('Erster Gedanke, und noch etwas')
})

test('lets no answer to an earlier count put back a count from before a write', async ({
  page,
  graphql,
}) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  let counted = 0
  graphql.answer({
    adminCloseSupportTicket: true,
    // the page's first question is answered last, with the count from before the tick
    adminCountOpenSupportTickets: async () => {
      counted += 1
      if (counted === 1) {
        await held
        return {
          forModeration: 5,
          forMember: 1,
          onResubmission: 0,
          elsewhere: 0,
          elsewhereOnResubmission: 0,
          off: false,
        }
      }
      return {
        forModeration: 4,
        forMember: 1,
        onResubmission: 0,
        elsewhere: 0,
        elsewhereOnResubmission: 0,
        off: false,
      }
    },
  })
  const entry = page.locator('nav.navbar').getByRole('link', { name: de.navbar.support })
  await open(page)
  await row(page, 0).getByRole('button', { name: de.support.close }).click()
  await dialog(page).getByRole('button', { name: de.support.confirmClose.yes }).click()
  await expect(entry.locator('.badge')).toHaveText('5')

  release()
  await settled(page)
  await expect(entry.locator('.badge')).toHaveText('5')
})

test('empties the field with "Abbrechen", and sends nothing', async ({ page, graphql }) => {
  await opened(page)
  await field(page).fill('Doch nicht')
  await button(page, de.form.cancel).click()
  await expect(field(page)).toHaveValue('')
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([])
})

test('keeps the words and says why where the server refuses', async ({ page, graphql }) => {
  graphql.answer({
    adminCreateSupportTicketMessage: new Failure('SUPPORT_TICKET_MESSAGES_REACHED'),
  })
  await opened(page)
  await field(page).fill('Noch eine Antwort')
  await button(page, de.support.answer).click()
  await expect(toast(page, de.support.messagesReached.replace('{max}', '100'))).toBeVisible()
  await expect(field(page)).toHaveValue('Noch eine Antwort')
  // done or refused, the list is asked for anew
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)

  await choose(page, de.moderator.notice)
  await field(page).fill('Noch eine Notiz')
  await button(page, de.save).click()
  await expect(toast(page, de.support.notesReached.replace('{max}', '100'))).toBeVisible()
  await expect(field(page)).toHaveValue('Noch eine Notiz')

  graphql.answer({ adminCreateSupportTicketMessage: new Failure('SUPPORT_TICKET_NOT_FOUND') })
  await button(page, de.save).click()
  await expect(toast(page, de.support.notFound)).toBeVisible()
})

test('answers a closed request too, and none that is deleted', async ({ page, graphql }) => {
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await details(page, 0).click()
  await expect(field(page)).toBeVisible()
  // a closed request has neither the tick nor a delete
  await expect(row(page, 0).getByRole('button', { name: de.support.close })).toHaveCount(0)

  await tab(page, de.support.tab.deleted).click()
  await expect(rows(page)).toHaveCount(1)
  await details(page, 0).click()
  // the thread is drawn, and in the same pass the form would be
  await expect(card(page).locator('.contribution-messages-list')).toBeVisible()
  await expect.poll(() => asked(graphql, 'adminListSupportTicketMessages').length).toBe(2)
  await expect(card(page).locator('textarea')).toHaveCount(0)
})

for (const [decision, mutation, words, done] of [
  ['close', 'adminCloseSupportTicket', de.support.confirmClose, de.support.closed],
  ['delete', 'adminDeleteSupportTicket', de.support.confirmDelete, de.support.deleted],
] as const) {
  test(`asks before it ${decision}s a request, then asks for the list and the count anew`, async ({
    page,
    graphql,
  }) => {
    graphql.answer({ [mutation]: true })
    await open(page)
    await row(page, 2)
      .getByRole('button', { name: decision === 'close' ? de.support.close : de.delete })
      .click()

    await expect(dialog(page).locator('.modal-title')).toHaveText(words.title)
    await expect(dialog(page).locator('.modal-body')).toHaveText(words.body)
    await dialog(page).getByRole('button', { name: words.yes }).click()
    await expect(dialog(page)).toHaveCount(0)
    await expect(toast(page, done)).toBeVisible()
    expect(asked(graphql, mutation)).toEqual([{ supportTicketId: 3 }])
    await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)
    await expect.poll(() => asked(graphql, 'adminCountOpenSupportTickets').length).toBe(2)
  })
}

test('sends nothing where the question is answered no', async ({ page, graphql }) => {
  await open(page)
  await row(page, 0).getByRole('button', { name: de.delete }).click()
  await dialog(page).getByRole('button', { name: de.overlay.cancel }).click()
  await expect(dialog(page)).toHaveCount(0)
  expect(asked(graphql, 'adminDeleteSupportTicket')).toEqual([])
})

test('sends a decision once, also where its button is pressed again while it goes', async ({
  page,
  graphql,
}) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    adminCloseSupportTicket: async () => {
      await held
      return true
    },
  })
  await open(page)
  for (let pressed = 0; pressed < 2; pressed++) {
    await row(page, 0).getByRole('button', { name: de.support.close }).click()
    await dialog(page).getByRole('button', { name: de.support.confirmClose.yes }).click()
  }
  release()
  await expect(toast(page, de.support.closed)).toBeVisible()
  expect(asked(graphql, 'adminCloseSupportTicket')).toEqual([{ supportTicketId: 1 }])
})

test('says in words when a decision is refused, and asks for the list anew', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminDeleteSupportTicket: new Failure('SUPPORT_TICKET_NOT_FOUND') })
  await open(page)
  await row(page, 0).getByRole('button', { name: de.delete }).click()
  await dialog(page).getByRole('button', { name: de.support.confirmDelete.yes }).click()
  await expect(toast(page, de.support.notFound)).toBeVisible()
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)
})

// The menu counts the open requests of "Meine Gruppen" (MG2), the open tab what its list holds
// (Bernd, 26.11.2026): calm beside the menu's red.
test('counts "Meine Gruppen" at the menu entry and the list at the open tab', async ({
  page,
  graphql,
}) => {
  const entry = menuBadge(page)
  await open(page)
  await expect(entry).toHaveText('6')
  await expect(entry).toHaveClass(/text-bg-danger/)
  await expect(openNumber(page)).toHaveText('30')
  await expect(openNumber(page)).toHaveClass(/bg-body-secondary/)
  await expect(openNumber(page)).not.toHaveClass(/text-bg-danger/)

  // after a write, both as they are now: the menu's count, and the list
  graphql.answer({ adminCloseSupportTicket: true })
  graphql.answer({
    adminCountOpenSupportTickets: {
      forModeration: 4,
      forMember: 1,
      onResubmission: 0,
      elsewhere: 0,
      elsewhereOnResubmission: 0,
      off: false,
    },
    adminListSupportTickets: ticketList([...tickets.slice(1), own], 29),
  })
  await row(page, 0).getByRole('button', { name: de.support.close }).click()
  await dialog(page).getByRole('button', { name: de.support.confirmClose.yes }).click()
  await expect(entry).toHaveText('5')
  await expect(openNumber(page)).toHaveText('29')

  // nothing open in "Meine Gruppen": the menu shows no number, the tab what its list holds
  graphql.answer({
    adminCountOpenSupportTickets: {
      forModeration: 0,
      forMember: 0,
      onResubmission: 0,
      elsewhere: 0,
      elsewhereOnResubmission: 0,
      off: false,
    },
  })
  await page.reload()
  await expect(rows(page)).toHaveCount(5)
  await expect(entry).toHaveCount(0)
  await expect(openNumber(page)).toHaveText('29')
})

// Beside another tab the number at "Offen" stays as the open tab counted it, and follows the search
// in a count of its own: the list's count, for a page of one (Bernd, 26.11.2026).
test('keeps the number at "Offen" beside another tab, and counts it there with the search', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: (variables: { query: string; statuses: string[] }) =>
      variables.query === 'Garten'
        ? ticketList([tickets[0]], 1)
        : (byTab as (asked: object) => unknown)(variables),
  })
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await expect(openNumber(page)).toHaveText('30')
  await settled(page)
  // the tab changed without a count
  expect(openCounted(graphql)).toEqual([])

  const counting = page.waitForRequest((request) =>
    /"pageSize":1[,}]/.test(request.postData() ?? ''),
  )
  await page.getByPlaceholder(de.user_memo_search).fill('Garten')
  await expect(openNumber(page)).toHaveText('1')
  // the number alone: no words or addresses of a request come along for it
  expect((await counting).postData()).not.toMatch(/tickets|userEmail/)
  expect(openCounted(graphql)).toEqual([
    {
      statuses: ['OPEN', 'IN_PROGRESS'],
      currentPage: 1,
      pageSize: 1,
      query: 'Garten',
      creationGroup: '*handled',
      hideResubmission: true,
    },
  ])
  // the menu counts "Meine Gruppen", whatever the page shows
  await expect(menuBadge(page)).toHaveText('6')
})

test('steps back a page where the last request of the last page goes', async ({
  page,
  graphql,
}) => {
  // 26 open requests: the second page holds one, until it is closed
  let openCount = 26
  graphql.answer({
    adminCloseSupportTicket: () => {
      openCount = 25
      return true
    },
    adminListSupportTickets: ({ currentPage }: { currentPage: number }) =>
      currentPage === 2 && openCount === 26
        ? ticketList([listedTicket(26, 26)], openCount)
        : currentPage === 2
          ? ticketList([], openCount)
          : ticketList([...tickets, own], openCount),
  })
  await signIn(page, '/support')
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect(rows(page)).toHaveCount(1)
  await row(page, 0).getByRole('button', { name: de.support.close }).click()
  await dialog(page).getByRole('button', { name: de.support.confirmClose.yes }).click()

  await expect(rows(page)).toHaveCount(6)
  expect(
    asked(graphql, 'adminListSupportTickets').map(
      (variables) => (variables as { currentPage: number }).currentPage,
    ),
  ).toEqual([1, 2, 2, 1])
  await expect(page.getByRole('menuitem', { name: 'Go to page 2' })).toHaveCount(0)
})

// K4: the search, the group filter and the magnifier, as on the creation page
const groupFilter = (page: Page) => page.getByTestId('support-group-filter')
const searchField = (page: Page) => page.getByPlaceholder(de.user_memo_search)
const OPEN_TAB = {
  statuses: ['OPEN', 'IN_PROGRESS'],
  currentPage: 1,
  pageSize: 25,
  hideResubmission: true,
}
// a search finds nothing in these tests, no search what the tab holds
const nothingFound: Answer = (variables: { query: string; statuses: string[] }) =>
  variables.query ? ticketList([]) : (byTab as (asked: object) => unknown)(variables)

test('searches from the first page, and keeps the search over the tabs and for the moderator', async ({
  page,
  graphql,
}) => {
  await open(page)
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect.poll(() => listAsked(graphql).length).toBe(2)
  await searchField(page).fill('Garten Bibi')
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, query: 'Garten Bibi', creationGroup: '*handled' })

  await tab(page, de.support.tab.closed).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({
      ...OPEN_TAB,
      statuses: ['CLOSED'],
      hideResubmission: false,
      query: 'Garten Bibi',
      creationGroup: '*handled',
    })
  const kept = await page.evaluate((key) => localStorage.getItem(key), KEPT)
  expect(JSON.parse(kept ?? '{}')[moderator.gradidoID]).toEqual({
    '/support': 'Garten Bibi',
    '/support#tab': 1,
  })
  await page.reload()
  await expect(searchField(page)).toHaveValue('Garten Bibi')
  await expect(rows(page)).toHaveCount(2)

  // the × empties it
  await page.getByRole('button', { name: de.search.clear }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({
      ...OPEN_TAB,
      statuses: ['CLOSED'],
      hideResubmission: false,
      query: '',
      creationGroup: '*handled',
    })
})

test('lets a kept search that finds nothing give way, and keeps one typed here', async ({
  page,
  graphql,
}) => {
  await open(page)
  await page.evaluate(
    ([key, id]) => localStorage.setItem(key, JSON.stringify({ [id]: { '/support': 'vergessen' } })),
    [KEPT, moderator.gradidoID],
  )
  graphql.answer({ adminListSupportTickets: nothingFound })
  const before = listAsked(graphql).length
  await page.reload()
  await expect(rows(page)).toHaveCount(6)
  await expect(searchField(page)).toHaveValue('')
  expect(
    listAsked(graphql)
      .slice(before)
      .map((variables) => variables.query),
  ).toEqual(['vergessen', ''])
  const kept = await page.evaluate((key) => localStorage.getItem(key), KEPT)
  expect(JSON.parse(kept ?? '{}')[moderator.gradidoID]).toEqual({})

  await searchField(page).fill('niemand')
  await expect(rows(page)).toHaveCount(0)
  await expect(searchField(page)).toHaveValue('niemand')
})

// MG5: "Meine Gruppen" that turns out switched off finds nothing, whatever the search: the list
// asked then says whether a kept search gives way -- whichever of the two answers comes first
const keepSearch = (page: Page, search: string) =>
  page.addInitScript(
    ([key, kept]) => localStorage.setItem(key, kept),
    [KEPT, JSON.stringify({ [moderator.gradidoID]: { '/support': search } })],
  )

test('loses no kept search where the support turns out switched off after the list (MG5)', async ({
  page,
  graphql,
}) => {
  await keepSearch(page, 'member1')
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    handledSupportGroups: () => new Promise((resolve) => held.push(resolve)),
    adminListSupportTickets: ({ creationGroup }: { creationGroup: string }) =>
      creationGroup === '*handled' ? ticketList([], 0) : ticketList([tickets[0]], 1),
  })
  const listed = page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes('adminListSupportTickets')),
  )
  await signIn(page, '/support')
  await (await listed).finished()
  await expect.poll(() => held.length).toBe(1)
  held[0]({ groupIds: [], untagged: false, off: true })

  await expect(rows(page)).toHaveCount(1)
  await expect(searchField(page)).toHaveValue('member1')
  expect(listAsked(graphql)).toEqual([
    { ...OPEN_TAB, query: 'member1', creationGroup: '*handled' },
    { ...OPEN_TAB, query: 'member1', creationGroup: '' },
  ])
})

test('gives a kept search up where the support turns out switched off before the list (MG5)', async ({
  page,
  graphql,
}) => {
  await keepSearch(page, 'vergessen')
  graphql.answer({
    handledSupportGroups: { groupIds: [], untagged: false, off: true },
    // the first list never answers here: the choice overtakes it
    adminListSupportTickets: ({
      creationGroup,
      query,
    }: {
      creationGroup: string
      query: string
    }) =>
      creationGroup === '*handled'
        ? new Promise(() => undefined)
        : query === 'vergessen'
          ? ticketList([], 0)
          : ticketList([tickets[0]], 1),
  })
  await signIn(page, '/support')

  await expect(rows(page)).toHaveCount(1)
  await expect(searchField(page)).toHaveValue('')
  expect(listAsked(graphql)).toEqual([
    { ...OPEN_TAB, query: 'vergessen', creationGroup: '*handled' },
    { ...OPEN_TAB, query: 'vergessen', creationGroup: '' },
    { ...OPEN_TAB, query: '', creationGroup: '' },
  ])
})

test('filters by group from the first page, and opens on all the moderator sees', async ({
  page,
  graphql,
}) => {
  await open(page)
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect.poll(() => listAsked(graphql).length).toBe(2)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    'Garten',
    // below a divider, a way and no choice (MG2)
    de.creationGroupFilter.chooseMine,
  ])
  await groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, query: '', creationGroup: '', creationGroupId: 1 })
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText('Garten')

  // the filter is not kept: the page opens on all again -- "Meine Gruppen", which for one who
  // chose nothing is everything (MG2)
  await page.reload()
  await expect(rows(page)).toHaveCount(6)
  expect(listAsked(graphql).at(-1)).toEqual({ ...OPEN_TAB, query: '', creationGroup: '*handled' })
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
})

for (const [who, scope, first, choices] of [
  [
    'a moderator of a group and of the requests without one',
    { visibleCreationGroups: ['kueche'], seesUntagged: true },
    '',
    [
      de.creationGroupFilter.all,
      de.creationGroupFilter.grouped,
      de.creationGroupFilter.untagged,
      '#kueche',
    ],
  ],
  [
    'a moderator of a group alone',
    { visibleCreationGroups: ['kueche'], seesUntagged: false },
    '*grouped',
    [de.creationGroupFilter.grouped, '#kueche'],
  ],
  [
    'a moderator of the requests without a group alone',
    { visibleCreationGroups: [], seesUntagged: true },
    '*untagged',
    [de.creationGroupFilter.untagged],
  ],
] as const) {
  test(`opens ${who} on all they see`, async ({ page, graphql }) => {
    const scoped = {
      ...moderator,
      role: 'MODERATOR',
      seesAllCreationGroups: false,
      visibleCreationGroups: [...scope.visibleCreationGroups],
      seesUntagged: scope.seesUntagged,
    }
    graphql.answer(signedInAnswers(scoped))
    await signIn(page, '/support', scoped)
    await expect(rows(page)).toHaveCount(6)

    expect(listAsked(graphql)).toEqual([{ ...OPEN_TAB, query: '', creationGroup: first }])
    await groupFilter(page).locator('.dropdown-toggle').click()
    await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([...choices])
  })
}

// "Meine Gruppen" (MG2): the filter of the creation page -- the first row, the fixed ones, then only
// the groups ticked, and at the end the way to the page of the choice -- over the column "Support"
// of that page (MG2b)
test('opens on "Meine Gruppen" for whoever chose, and offers their groups alone (MG2)', async ({
  page,
  graphql,
}) => {
  graphql.answer({ handledSupportGroups: { groupIds: [2], untagged: false, off: false } })
  await open(page)

  expect(listAsked(graphql)).toEqual([{ ...OPEN_TAB, query: '', creationGroup: '*handled' }])
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(
    de.creationGroupFilter.mine,
  )
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.mine,
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    de.creationGroupFilter.editMine,
  ])
  await groupFilter(page).locator('.dropdown-item', { hasText: de.creationGroupFilter.all }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, query: '', creationGroup: '' })
  // handing a request on still offers every group (K4): where to hand it, not what I handle
  await row(page, 0).locator('.group-select .dropdown-toggle').click()
  await expect(row(page, 0).locator('.group-select .dropdown-item')).toHaveText([
    de.contribution.noGroup,
    '#kueche',
    'Garten',
  ])
})

// The two columns part (MG2b): a choice in the column "Schöpfung" narrows nothing here.
test('follows the column "Support" alone, whatever the column "Schöpfung" holds (MG2b)', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    handledCreationGroups: { groupIds: [2], untagged: false, off: false },
    handledSupportGroups: { groupIds: [], untagged: false, off: false },
  })
  await open(page)

  expect(listAsked(graphql)).toEqual([{ ...OPEN_TAB, query: '', creationGroup: '*handled' }])
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    'Garten',
    de.creationGroupFilter.chooseMine,
  ])
  expect(graphql.sentFor('handledSupportGroups')).toHaveLength(1)
})

// MG5: the support switched off: the page opens on everything (before the admin knows it asked "Meine
// Gruppen", which finds nothing then), "Meine Gruppen" is not offered, and the way there stays --
// later openings ask everything from the start
test('opens on everything, without "Meine Gruppen", where the support is switched off (MG5)', async ({
  page,
  graphql,
}) => {
  graphql.answer({ handledSupportGroups: { groupIds: [2], untagged: false, off: true } })
  await open(page)
  await expect
    .poll(() => listAsked(graphql).map((asked) => asked.creationGroup))
    .toEqual(['*handled', ''])
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
    'Garten',
    de.creationGroupFilter.editMine,
  ])

  await page.reload()
  await expect(rows(page)).toHaveCount(6)
  expect(listAsked(graphql).map((asked) => asked.creationGroup)).toEqual(['*handled', '', ''])
})

test('leads from the filter to "Meine Gruppen", and leaves the filter as it is (MG2)', async ({
  page,
  graphql,
}) => {
  graphql.answer({ handledSupportGroups: { groupIds: [2], untagged: false, off: false } })
  await open(page)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).getByTestId('support-group-filter-mine').click()

  await expect(page).toHaveURL(/\/admin\/my-groups$/)
  await expect(page.getByRole('heading', { name: de.myGroups.title })).toBeVisible()
  // no other list was asked for: the line is a way, not a choice
  expect(listAsked(graphql)).toEqual([{ ...OPEN_TAB, query: '', creationGroup: '*handled' }])
})

// "" is on offer with a choice only (MG2, as MG1): picked while the page still knew a choice that
// was cleared on another device, the filter names the same list by the row that now means everything.
test('names the whole list where the choice was cleared elsewhere as it was picked (MG2)', async ({
  page,
  graphql,
}) => {
  // the page of the choice keeps a choice of the support (MG2b) ...
  graphql.answer({ handledSupportGroups: { groupIds: [1], untagged: false, off: false } })
  await signIn(page, '/my-groups')
  await expect
    .poll(
      async () =>
        JSON.parse((await page.evaluate(() => localStorage.getItem('gradido-admin'))) ?? '{}')
          .handledSupportGroups?.groupIds,
    )
    .toEqual([1])
  // ... which another device clears before the support page asks for it
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    creationGroups: () => new Promise((resolve) => held.push(resolve)),
    handledSupportGroups: { groupIds: [], untagged: false, off: false },
  })
  await page.locator('nav.navbar').getByRole('link', { name: de.navbar.support }).click()
  await expect(rows(page)).toHaveCount(6)
  await groupFilter(page).locator('.dropdown-toggle').click()
  await groupFilter(page).locator('.dropdown-item', { hasText: de.creationGroupFilter.all }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, query: '', creationGroup: '' })

  await expect.poll(() => held.length).toBe(1)
  held[0](groups)
  // the answer read: the groups stand in the filter
  await expect(groupFilter(page).locator('.dropdown-item', { hasText: 'Garten' })).toHaveCount(1)
  await expect(groupFilter(page).locator('.dropdown-toggle')).toHaveText(de.creationGroupFilter.all)
  // the same list, not asked for again -- and the next page asks it by its new name
  expect(listAsked(graphql)).toHaveLength(2)
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, currentPage: 2, query: '', creationGroup: '*handled' })
})

// ⛔ The rule of the cleared choice is for whoever may choose: a moderator of a group and of no
// group begins on "" (SUA-026), and stays there once the groups came.
test('keeps a moderator of a group and of no group on "(mit und ohne Gruppe)" (MG2)', async ({
  page,
  graphql,
}) => {
  const scoped = {
    ...moderator,
    role: 'MODERATOR',
    seesAllCreationGroups: false,
    visibleCreationGroups: ['kueche'],
    seesUntagged: true,
  }
  graphql.answer(signedInAnswers(scoped))
  await signIn(page, '/support', scoped)
  await expect(rows(page)).toHaveCount(6)
  await groupFilter(page).locator('.dropdown-toggle').click()
  // the groups came, and no way to "Meine Gruppen": the scope is the list
  await expect(groupFilter(page).locator('.dropdown-item')).toHaveText([
    de.creationGroupFilter.all,
    de.creationGroupFilter.grouped,
    de.creationGroupFilter.untagged,
    '#kueche',
  ])
  await expect(groupFilter(page).locator('.dropdown-item.active')).toHaveText(
    de.creationGroupFilter.all,
  )
  await groupFilter(page).locator('.dropdown-toggle').click()
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, currentPage: 2, query: '', creationGroup: '' })
})

test('searches for the member of a row with its magnifier: the address, else the username', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([
      listedTicket(1, 1),
      listedTicket(2, 2, { userEmail: null }),
    ]),
  })
  await signIn(page, '/support')
  await expect(rows(page)).toHaveCount(2)
  await row(page, 0).getByRole('button', { name: de.support.searchMember }).click()
  await expect(searchField(page)).toHaveValue('member1@example.org')
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, query: 'member1@example.org', creationGroup: '*handled' })

  await row(page, 1).getByRole('button', { name: de.support.searchMember }).click()
  await expect(searchField(page)).toHaveValue('member2')
})

// K4: the resubmission -- the box of the form, the line of the row, and the open tab without
const box = (page: Page) => card(page).getByTestId('support-resubmission-box')
const day = (page: Page) => card(page).getByTestId('support-resubmission-day')
const time = (page: Page) => card(page).getByTestId('support-resubmission-time')
const hideBox = (page: Page) => page.getByLabel(de.hide_resubmission)

test('hides on the open tab what waits for a resubmission, at every opening, and shows it once asked', async ({
  page,
  graphql,
}) => {
  await open(page)
  await expect(hideBox(page)).toBeChecked()
  await page.getByRole('menuitem', { name: 'Go to page 2' }).click()
  await expect.poll(() => listAsked(graphql).length).toBe(2)
  await hideBox(page).uncheck()
  await expect
    .poll(() => listAsked(graphql).at(-1))
    .toEqual({ ...OPEN_TAB, hideResubmission: false, query: '', creationGroup: '*handled' })

  // the other tabs hide nothing, and have no box
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await settled(page)
  await expect(hideBox(page)).toHaveCount(0)
  expect(listAsked(graphql).at(-1)).toMatchObject({ hideResubmission: false })
  // not kept: the next opening hides again
  await tab(page, de.support.tab.open).click()
  await page.reload()
  await expect(hideBox(page)).toBeChecked()
  expect(listAsked(graphql).at(-1)).toMatchObject({ hideResubmission: true })
})

test('says below the words when a request is wanted back, while that is still to come', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([
      listedTicket(1, 1, { resubmissionAt: '2030-11-20T08:00:00.000Z' }),
      listedTicket(2, 2, { resubmissionAt: '2020-01-01T08:00:00.000Z' }),
    ]),
  })
  await signIn(page, '/support')
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, 0)).toContainText('Wiedervorlage: 20.11.2030, 09:00')
  await expect(row(page, 1)).not.toContainText(de.hide_resubmission.split(' ')[0])
  await expect(row(page, 1)).not.toContainText('Wiedervorlage:')
})

test('opens the box as the request came: its moment while still to come, empty once due', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTickets: ticketList([
      listedTicket(1, 1, { resubmissionAt: '2030-11-20T08:00:00.000Z' }),
      listedTicket(2, 2, { resubmissionAt: '2020-01-01T08:00:00.000Z' }),
    ]),
  })
  await signIn(page, '/support')
  await details(page, 0).click()
  await expect(box(page)).toBeChecked()
  await expect(day(page)).toHaveValue('2030-11-20')
  await expect(time(page)).toHaveValue('09:00')
  await details(page, 0).click()
  await details(page, 1).click()
  await expect(box(page)).not.toBeChecked()
  await expect(day(page)).toHaveCount(0)
})

test('answers with a resubmission as an ISO moment, and closes nothing while the box is set', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  await field(page).fill('Ich melde mich nächste Woche.')
  await box(page).check()
  // without a day nothing goes
  await expect(button(page, de.support.answer)).toBeDisabled()
  await day(page).fill('2030-11-20')
  await time(page).fill('09:00')
  await expect(button(page, de.support.answer)).toBeEnabled()
  await expect(button(page, de.support.answerAndClose)).toBeDisabled()
  await expect(
    card(page).locator('span[title]', {
      has: page.getByRole('button', { name: de.support.answerAndClose, exact: true }),
    }),
  ).toHaveAttribute('title', de.support.closingWaits)
  await button(page, de.support.answer).click()

  await expect(toast(page, de.message.request)).toBeVisible()
  // the moment where the moderator sits (Berlin, winter time): 09:00 is 08:00 UTC
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Ich melde mich nächste Woche.',
      type: 'DIALOG',
      close: false,
      resubmissionAt: '2030-11-20T08:00:00.000Z',
    },
  ])
})

test('sends no resubmission in the past, and none with a time that is no time', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await opened(page)
  await choose(page, de.moderator.notice)
  await field(page).fill('Rückruf vereinbart')
  await box(page).check()
  await day(page).fill('2020-01-01')
  await button(page, de.save).click()
  await expect(toast(page, de.contributionMessagesForm.resubmissionDateInPast)).toBeVisible()
  await day(page).fill('2030-11-20')
  await time(page).fill('9')
  await expect(button(page, de.save)).toBeDisabled()
  // made whole as the field is left
  await time(page).blur()
  await expect(time(page)).toHaveValue('09:00')
  await button(page, de.save).click()
  await expect(toast(page, de.message.request)).toBeVisible()
  expect(asked(graphql, 'adminCreateSupportTicketMessage')).toEqual([
    {
      supportTicketId: 1,
      message: 'Rückruf vereinbart',
      type: 'MODERATOR',
      close: false,
      resubmissionAt: '2030-11-20T08:00:00.000Z',
    },
  ])
})

test('sends nothing of a box it did not touch: the request keeps what it has, and the box follows it', async ({
  page,
  graphql,
}) => {
  // waiting until Monday; after the first note the list says the member took it away meanwhile
  let waits = true
  graphql.answer({
    adminCreateSupportTicketMessage: () => {
      waits = false
      return { id: 99 }
    },
    adminListSupportTickets: () =>
      ticketList([
        listedTicket(1, 1, { resubmissionAt: waits ? '2030-11-20T08:00:00.000Z' : null }),
        listedTicket(2, 2),
      ]),
  })
  await signIn(page, '/support')
  await details(page, 0).click()
  await expect(box(page)).toBeChecked()
  await choose(page, de.moderator.notice)
  await field(page).fill('Rückruf vereinbart')
  await button(page, de.save).click()
  await expect(toast(page, de.message.request)).toBeVisible()
  const [first] = asked(graphql, 'adminCreateSupportTicketMessage')
  expect(first).toEqual({
    supportTicketId: 1,
    message: 'Rückruf vereinbart',
    type: 'MODERATOR',
    close: false,
  })
  expect('resubmissionAt' in first).toBe(false)
  // the new list has none: the untouched box follows it, and the next note sends nothing either
  await expect(box(page)).not.toBeChecked()
  await field(page).fill('Noch ein Vermerk')
  await button(page, de.save).click()
  await expect.poll(() => asked(graphql, 'adminCreateSupportTicketMessage').length).toBe(2)
  expect('resubmissionAt' in asked(graphql, 'adminCreateSupportTicketMessage')[1]).toBe(false)
  // touched, it goes: ticked off it takes the resubmission away
  await box(page).check()
  await box(page).uncheck()
  await field(page).fill('Doch nicht warten')
  await button(page, de.save).click()
  await expect.poll(() => asked(graphql, 'adminCreateSupportTicketMessage').length).toBe(3)
  expect(asked(graphql, 'adminCreateSupportTicketMessage')[2]).toMatchObject({
    resubmissionAt: null,
  })
})

test('has no box for a note under a closed request, and one for an answer there', async ({
  page,
}) => {
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await details(page, 0).click()
  await expect(box(page)).toBeVisible()
  await choose(page, de.moderator.notice)
  await expect(box(page)).toHaveCount(0)
})

test('keeps a box set for an answer while a note goes that has none, and sends it with the answer', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminCreateSupportTicketMessage: { id: 99 } })
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await details(page, 0).click()
  await box(page).check()
  await day(page).fill('2030-11-20')
  await time(page).fill('09:00')
  // a closed request's note has no box: nothing of it goes, and it stays set for the answer
  await choose(page, de.moderator.notice)
  await field(page).fill('Rückruf vereinbart')
  await button(page, de.save).click()
  await expect.poll(() => asked(graphql, 'adminCreateSupportTicketMessage').length).toBe(1)
  expect('resubmissionAt' in asked(graphql, 'adminCreateSupportTicketMessage')[0]).toBe(false)
  await choose(page, de.moderator.message)
  await expect(box(page)).toBeChecked()
  await field(page).fill('Ich melde mich nächste Woche.')
  await button(page, de.support.answer).click()
  await expect.poll(() => asked(graphql, 'adminCreateSupportTicketMessage').length).toBe(2)
  expect(asked(graphql, 'adminCreateSupportTicketMessage')[1]).toMatchObject({
    type: 'DIALOG',
    resubmissionAt: '2030-11-20T08:00:00.000Z',
  })
})

// K4: handing a request on to another group, from the dropdown of its row
const pickGroup = async (page: Page, index: number, group: string) => {
  await row(page, index).locator('.group-select .dropdown-toggle').click()
  await row(page, index).locator('.group-select .dropdown-item', { hasText: group }).click()
}
const shownGroup = (page: Page, index: number) =>
  row(page, index).locator('.group-select .dropdown-toggle')

test('hands an open request on to another group once asked, then asks for the list and the count anew', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminReassignSupportTicket: true })
  await open(page)
  await expect(shownGroup(page, 0)).toHaveText('Garten')
  await expect(shownGroup(page, 0)).toHaveAttribute('aria-label', de.support.reassign)

  await pickGroup(page, 0, '#kueche')
  await expect(dialog(page).locator('.modal-title')).toHaveText(de.support.reassign)
  await expect(dialog(page).locator('.modal-body p')).toHaveText([
    'Diese Anfrage von Garten an #kueche weiterreichen?',
    de.support.reassignHint,
  ])
  // what is asked stands in the dropdown meanwhile
  await expect(shownGroup(page, 0)).toHaveText('#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expect(toast(page, de.support.reassigned)).toBeVisible()
  expect(asked(graphql, 'adminReassignSupportTicket')).toEqual([
    { supportTicketId: 1, creationGroupId: 2 },
  ])
  // whether the request is still in the list is the server's to say
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)
  await expect.poll(() => asked(graphql, 'adminCountOpenSupportTickets').length).toBe(2)
})

// An answer to an earlier question, coming late, does not put back its number: the question asked
// last decides -- on the open tab its list, beside another tab the count.
test('keeps the number of the search last typed, also where the first list answers late', async ({
  page,
  graphql,
}) => {
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    adminListSupportTickets: (variables: { query: string; pageSize: number }) => {
      if (variables.query === '' && variables.pageSize !== 1 && held.length === 0) {
        return new Promise((resolve) => held.push(resolve))
      }
      return variables.query === 'Garten'
        ? ticketList([tickets[0]], 1)
        : (byTab as (asked: object) => unknown)(variables)
    },
  })
  await signIn(page, '/support')
  await expect.poll(() => held.length).toBe(1)
  await page.getByPlaceholder(de.user_memo_search).fill('Garten')
  await expect(rows(page)).toHaveCount(1)
  await expect(openNumber(page)).toHaveText('1')

  held[0](ticketList([...tickets, own], 30))
  await settled(page)
  await expect(openNumber(page)).toHaveText('1')
  await expect(rows(page)).toHaveCount(1)
})

test('keeps the number of the search last typed beside another tab, also where an earlier count answers late', async ({
  page,
  graphql,
}) => {
  const held: ((answer: unknown) => void)[] = []
  graphql.answer({
    adminListSupportTickets: (variables: { query: string; pageSize: number }) => {
      if (variables.pageSize !== 1) {
        return (byTab as (asked: object) => unknown)(variables)
      }
      if (variables.query === 'Gar') {
        return new Promise((resolve) => held.push(resolve))
      }
      return ticketList([tickets[0]], variables.query === 'Garten' ? 1 : 30)
    },
  })
  await open(page)
  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await page.getByPlaceholder(de.user_memo_search).fill('Gar')
  await expect.poll(() => held.length).toBe(1)
  await page.getByPlaceholder(de.user_memo_search).fill('Garten')
  await expect(openNumber(page)).toHaveText('1')

  held[0](ticketList([tickets[0]], 17))
  await settled(page)
  await expect(openNumber(page)).toHaveText('1')
})

// A write beside another tab: the number at "Offen" is counted anew, as the menu's is.
test('counts the number at "Offen" anew after handing a request on beside another tab', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminReassignSupportTicket: true })
  await open(page)
  await tab(page, de.support.tab.all).click()
  await expect(rows(page)).toHaveCount(9)
  await settled(page)
  expect(openCounted(graphql)).toEqual([])

  graphql.answer({
    adminListSupportTickets: (variables: { pageSize: number }) =>
      variables.pageSize === 1
        ? ticketList([tickets[1]], 29)
        : (byTab as (asked: object) => unknown)(variables),
  })
  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(openNumber(page)).toHaveText('29')
  expect(openCounted(graphql)).toHaveLength(1)
})

test('hands on from "(ohne Gruppe)" and to it, a deleted member\'s request too', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminReassignSupportTicket: true })
  await open(page)

  await expect(shownGroup(page, 1)).toHaveText(de.contribution.noGroup)
  await pickGroup(page, 1, 'Garten')
  await expect(dialog(page).locator('.modal-body p').first()).toHaveText(
    `Diese Anfrage von ${de.contribution.noGroup} an Garten weiterreichen?`,
  )
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(toast(page, de.support.reassigned)).toBeVisible()
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)

  await pickGroup(page, 4, 'Garten')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await pickGroup(page, 0, de.contribution.noGroup)
  await expect(dialog(page).locator('.modal-body p').first()).toHaveText(
    `Diese Anfrage von Garten an ${de.contribution.noGroup} weiterreichen?`,
  )
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect
    .poll(() => asked(graphql, 'adminReassignSupportTicket'))
    .toEqual([
      { supportTicketId: 2, creationGroupId: 1 },
      { supportTicketId: 5, creationGroupId: 1 },
      { supportTicketId: 1, creationGroupId: null },
    ])
})

test('offers the dropdown on open requests only, on "Alle" too, and never on the own', async ({
  page,
}) => {
  await open(page)
  for (const index of [0, 1, 2, 3, 4]) {
    await expect(row(page, index).locator('.group-select')).toHaveCount(1)
  }
  // the own request: its group as text (SUA-018)
  await expect(row(page, 5).locator('.group-select')).toHaveCount(0)
  await expect(row(page, 5).locator('td').nth(3)).toContainText(de.contribution.noGroup)

  await tab(page, de.support.tab.closed).click()
  await expect(rows(page)).toHaveCount(2)
  await expect(page.locator('.support-tickets-table .group-select')).toHaveCount(0)

  await tab(page, de.support.tab.all).click()
  await expect(rows(page)).toHaveCount(9)
  // the five open ones that are not the own
  await expect(page.locator('.support-tickets-table .group-select')).toHaveCount(5)
})

test('puts the dropdown back where the question is answered no, or the server refuses', async ({
  page,
  graphql,
}) => {
  graphql.answer({ adminReassignSupportTicket: new Failure('SUPPORT_TICKET_MESSAGES_REACHED') })
  await open(page)

  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.overlay.cancel }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(shownGroup(page, 0)).toHaveText('Garten')
  await settled(page)
  expect(asked(graphql, 'adminReassignSupportTicket')).toEqual([])

  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(toast(page, 'Diese Anfrage ist schon 100 Mal weitergereicht worden.')).toBeVisible()
  await expect(shownGroup(page, 0)).toHaveText('Garten')
  await expect.poll(() => asked(graphql, 'adminListSupportTickets').length).toBe(2)

  graphql.answer({ adminReassignSupportTicket: new Failure('SUPPORT_TICKET_UNKNOWN_GROUP') })
  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(toast(page, de.support.unknownGroup)).toBeVisible()
})

test('sends a handing on once: while it goes, its dropdown takes no other pick', async ({
  page,
  graphql,
}) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  graphql.answer({
    adminReassignSupportTicket: async () => {
      await held
      return true
    },
  })
  await open(page)
  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(dialog(page)).toHaveCount(0)
  await pickGroup(page, 0, de.contribution.noGroup)
  // the pick is drawn -- the list closed in the same drawing -- and no question came
  await expect(row(page, 0).locator('.group-select .dropdown-menu')).not.toHaveClass(/show/)
  await expect(dialog(page)).toHaveCount(0)
  await expect(shownGroup(page, 0)).toHaveText('#kueche')

  release()
  await expect(toast(page, de.support.reassigned)).toBeVisible()
  expect(asked(graphql, 'adminReassignSupportTicket')).toEqual([
    { supportTicketId: 1, creationGroupId: 2 },
  ])
})

test("keeps the row's own group among the choices while the groups do not come", async ({
  page,
  graphql,
}) => {
  graphql.answer({ creationGroups: new Failure('the groups did not come') })
  await open(page)
  await expect(shownGroup(page, 0)).toHaveText('Garten')
  await shownGroup(page, 0).click()
  await expect(row(page, 0).locator('.group-select .dropdown-item')).toHaveText([
    de.contribution.noGroup,
    'Garten',
  ])
})

test('shows in the thread who handed a request on, from which group to which', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    adminListSupportTicketMessages: [
      ticketMessage(1),
      ticketMessage(2, {
        type: 'REASSIGNED',
        message: 'Garten\n',
        userAlias: 'peter',
        userId: 99,
        isModerator: true,
      }),
      // words in another shape: the head alone
      ticketMessage(3, {
        type: 'REASSIGNED',
        message: 'Garten',
        userAlias: 'peter',
        userId: 99,
        isModerator: true,
      }),
    ],
  })
  await open(page)
  await details(page, 0).click()

  const lines = card(page).locator('.contribution-messages-list-item')
  await expect(lines).toHaveCount(3)
  await expect(lines.nth(1).locator('[data-test="message-kind"]')).toHaveText(
    de.support.reassignedHead,
  )
  await expect(lines.nth(1).locator('[data-test="moderator-message"]')).toHaveText(
    `von Garten an ${de.contribution.noGroup}`,
  )
  await expect(lines.nth(1).locator('[data-test="moderator-name"]')).toHaveText('peter')
  await expect(lines.nth(2).locator('[data-test="message-kind"]')).toHaveText(
    de.support.reassignedHead,
  )
  await expect(lines.nth(2).locator('[data-test="moderator-message"]')).toHaveCount(0)
})

test('loads the thread of an opened request anew once it comes back in another group', async ({
  page,
  graphql,
}) => {
  let moved = false
  graphql.answer({
    adminReassignSupportTicket: () => {
      moved = true
      return true
    },
    adminListSupportTickets: () =>
      ticketList(
        [
          listedTicket(
            1,
            1,
            moved
              ? { creationGroupTag: 'kueche' }
              : { creationGroupTag: 'garten', creationGroupName: 'Garten' },
          ),
          ...tickets.slice(1),
          own,
        ],
        30,
      ),
  })
  await open(page)
  await details(page, 0).click()
  await expect.poll(() => asked(graphql, 'adminListSupportTicketMessages').length).toBe(1)

  await pickGroup(page, 0, '#kueche')
  await dialog(page).getByRole('button', { name: de.support.reassignConfirm }).click()
  await expect(toast(page, de.support.reassigned)).toBeVisible()
  await expect(shownGroup(page, 0)).toHaveText('#kueche')
  await expect.poll(() => asked(graphql, 'adminListSupportTicketMessages').length).toBe(2)
  // the row stays open
  await expect(card(page)).toBeVisible()
})

// The switch of new requests (K5, SUA-019) lives in the settings since 21.11.2026
// (supportSettings.spec.ts); above the list stands only a line while new requests are off -- for an
// administrator a way to the switch.
test.describe('the line of new requests switched off (K5)', () => {
  const box = (page: Page) => page.getByLabel(de.support.switch.label)
  const line = (page: Page) => page.locator('.support-switch-off')
  const asModerator = { ...moderator, role: 'MODERATOR' }
  const openAsModerator = async (page: Page) => {
    await signIn(page, '/support', asModerator)
    await expect(rows(page)).toHaveCount(6)
  }

  test('shows an administrator no box, and a line that leads to the switch while it is off', async ({
    page,
    graphql,
  }) => {
    graphql.answer({ supportTicketsMenu: { active: false } })
    await open(page)
    await expect(box(page)).toHaveCount(0)
    await expect(line(page)).toHaveText(de.support.switch.off)
    const search = await page.locator('.creation-filters').boundingBox()
    const above = await line(page).boundingBox()
    expect(above && search && above.y + above.height <= search.y).toBe(true)

    await page.getByTestId('support-switch-settings').click()
    await expect(page).toHaveURL(/\/admin\/support-settings$/)
    await expect(box(page)).not.toBeChecked()
  })

  test('shows an administrator nothing above the search while new requests are on', async ({
    page,
  }) => {
    await open(page)
    await settled(page)
    await expect(box(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
  })

  test('shows a moderator the line while new requests are off, without a way to the switch', async ({
    page,
    graphql,
  }) => {
    graphql.answer({ ...signedInAnswers(asModerator), supportTicketsMenu: { active: false } })
    await openAsModerator(page)
    await expect(line(page)).toHaveText(de.support.switch.off)
    await expect(page.getByTestId('support-switch-settings')).toHaveCount(0)
    await expect(box(page)).toHaveCount(0)
  })

  test('shows a moderator nothing while new requests are on', async ({ page, graphql }) => {
    graphql.answer(signedInAnswers(asModerator))
    await openAsModerator(page)
    await settled(page)
    await expect(line(page)).toHaveCount(0)
    await expect(box(page)).toHaveCount(0)
  })

  test('shows nothing where the server could not say', async ({ page, graphql }) => {
    graphql.answer({ supportTicketsMenu: null })
    await open(page)
    await settled(page)
    await expect(box(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
  })
})

// The lines of the start page (Bernd, 01.12.2026), as on the creation page: the open tab on just
// what the line counts, under a note with ✕ -- reached by a click on the line.
test.describe('opened from a line of the start page', () => {
  const note = (page: Page) => page.getByTestId('waiting-note')
  const asOpened = { query: '', creationGroup: '*handled' }
  const fromLine = async (page: Page, line: string) => {
    await signIn(page, '/')
    await page.getByTestId(line).getByRole('link').click()
  }

  test.beforeEach(({ graphql }) => {
    graphql.answer({
      // the start page's counts of the creation, which stand above the support's
      waitingForModeration: { contributionCount: 0 },
      waitingForMember: { contributionCount: 0 },
      allOpen: { contributionCount: 0 },
      everythingOpen: { contributionCount: 0 },
      adminCountOpenSupportTickets: { ...OPEN, onResubmission: 2 },
    })
  })

  test('lists just those of the line on the open tab, under its note, and forgets the address', async ({
    page,
    graphql,
  }) => {
    await fromLine(page, 'support-waiting-for-member')

    await expect(note(page)).toHaveText(de.waitingNote.member)
    await expect(page).toHaveURL(/\/admin\/support$/)
    await expect(tab(page, de.support.tab.open)).toHaveAttribute('aria-selected', 'true')
    await expect
      .poll(() => listAsked(graphql))
      .toEqual([{ ...OPEN_TAB, ...asOpened, statuses: ['IN_PROGRESS'] }])

    await page.getByRole('button', { name: de.waitingNote.clear }).click()

    await expect(note(page)).toHaveCount(0)
    await expect.poll(() => listAsked(graphql).at(-1)).toEqual({ ...OPEN_TAB, ...asOpened })
  })

  test('asks for what waits for the moderation', async ({ page, graphql }) => {
    await fromLine(page, 'support-waiting-for-moderation')

    await expect(note(page)).toHaveText(de.waitingNote.moderation)
    await expect
      .poll(() => listAsked(graphql))
      .toEqual([{ ...OPEN_TAB, ...asOpened, statuses: ['OPEN'] }])
  })

  test('lists the resubmissions alone, without the box, and another tab ends it', async ({
    page,
    graphql,
  }) => {
    await fromLine(page, 'support-on-resubmission')

    await expect(note(page)).toHaveText(de.waitingNote.resubmission)
    await expect(hideBox(page)).toHaveCount(0)
    await expect
      .poll(() => listAsked(graphql))
      .toEqual([{ ...OPEN_TAB, ...asOpened, hideResubmission: false, onlyResubmission: true }])

    await tab(page, de.support.tab.closed).click()

    await expect(note(page)).toHaveCount(0)
    // the number at "Offen" counted anew, without the line
    await expect
      .poll(() => openCounted(graphql).at(-1))
      .toEqual({ ...OPEN_TAB, ...asOpened, pageSize: 1 })
  })
})

test.describe('the matching of whoever asks', () => {
  const line = (page: Page) => card(page).getByTestId('support-matching')
  const view = (page: Page) => line(page).getByRole('button', { name: de.support.matching.view })
  const words = (text: string) => text.replace('{name}', 'member1')
  // the first request, from a member on the map unless a test says otherwise
  const openFirst = async (
    page: Page,
    graphql: { answer: (answers: Record<string, unknown>) => void },
    more: Record<string, unknown>,
    role = 'MODERATOR',
  ) => {
    await page.addInitScript(() => {
      const opened: unknown[] = []
      Object.assign(window, { opened })
      window.open = (...args: unknown[]) => {
        opened.push(args)
        return { focus: () => undefined } as unknown as Window
      }
    })
    const who = { ...moderator, role }
    graphql.answer({
      verifyLogin: who,
      adminListSupportTickets: ticketList([
        listedTicket(24, 1, { user: supportMember(1, { findableOnMap: true }), ...more }),
      ]),
    })
    await signIn(page, '/support', who)
    await details(page, 0).click()
    await expect(card(page)).toContainText('24')
  }
  const redirect = async (page: Page) => {
    const [[address]] = await page.evaluate(
      () => (window as unknown as { opened: string[][] }).opened,
    )
    return new URL(address).searchParams.get('redirect')
  }

  test('opens with their leave, by the number of the request', async ({ page, graphql }) => {
    await openFirst(page, graphql, { matchingVisible: true })
    await expect(line(page)).toContainText(words(de.support.matching.allowed))
    await view(page).click()
    expect(await redirect(page)).toBe('/matching/support/24?admin=%2Fsupport')
  })

  test('is not opened by a moderator without it, who is told to ask', async ({ page, graphql }) => {
    await openFirst(page, graphql, {})
    await expect(line(page)).toHaveText(words(de.support.matching.notAllowed))
    await expect(view(page)).toHaveCount(0)
  })

  test('opens for an administrator without it as well', async ({ page, graphql }) => {
    await openFirst(page, graphql, {}, 'ADMIN')
    await expect(line(page)).toContainText(words(de.support.matching.notAllowedAdmin))
    await view(page).click()
    expect(await redirect(page)).toBe(
      `/matching/member/${supportMember(1).gradidoID}?admin=%2Fsupport`,
    )
  })

  for (const [name, more] of [
    ['of a member who is not on the map', { user: supportMember(1), matchingVisible: true }],
    ['at a closed request', { status: 'CLOSED' }],
  ] as const) {
    test(`is not spoken of ${name}`, async ({ page, graphql }) => {
      await openFirst(page, graphql, more)
      await expect(line(page)).toHaveCount(0)
    })
  }
})
