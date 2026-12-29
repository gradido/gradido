// AI-GENERATED — not an architecture reference
// "Support": writing a request, the member's own requests with their threads, and what the
// community says of itself.
import type { Locator, Page } from '@playwright/test'
import { closeFileHint } from './fixtures/fileHint'
import { expect, Failure, settled, test } from './fixtures/graphql'
import {
  CHOSEN_PICTURE,
  FACE,
  pastePicture,
  SENT_PICTURE,
  sameElementPicture,
} from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const MONA = {
  userAlias: 'mona',
  userAvatarColorIndex: 3,
  userGradidoID: '3c4d5e6f-7081-4a92-8b3c-4d5e6f708192',
  userCommunityUuid: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
  userAvatarUpdatedAt: null,
}
// the member's own side of a thread
const OWN = { userAlias: 'bibi', userAvatarColorIndex: null }
// named: the old wallet's cache keeps a message by its type and id, and hands one without a type
// out empty
const message = (id: number, words: string, more = {}) => ({
  __typename: 'SupportTicketMessage',
  id,
  message: words,
  createdAt: '2026-11-21T09:30:00.000Z',
  type: 'DIALOG',
  image: null,
  ...MONA,
  ...more,
})
const ticket = (id: number, more = {}) => ({
  __typename: 'SupportTicket',
  id,
  text: 'Wie lade ich ein Bild hoch?\nEs klappt nicht.',
  status: 'OPEN',
  createdAt: '2026-11-20T08:00:00.000Z',
  creationGroupTag: 'garten',
  creationGroupName: 'Gemeinschaftsgarten',
  matchingVisible: false,
  image: null,
  ...more,
})
const tickets = (rows: ReturnType<typeof ticket>[], count = rows.length) => ({
  listSupportTickets: { count, tickets: rows },
})
const picture = (last: number) => ({
  __typename: 'ChatMessageImage',
  imageUuid: `50000000-0000-4000-8000-00000000000${last}`,
  width: 640,
  height: 480,
})
const FILE = 'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70'
const GARDEN = { id: 1, tag: 'garten', name: 'Gemeinschaftsgarten' }
const PAGE = {
  creationGroups: [GARDEN],
  suggestedCreationGroup: null,
  ...tickets([]),
  communityCreationGroups: [],
}

const page_ = (page: Page) => page.locator('.support-page')
// on a phone the header with the wallet's address lies over the page: the port differs
const address = (page: Page) => page.getByTestId('gradido-address-host')
const words = (page: Page) => page_(page).locator('[name="text"]')
const link = (page: Page) => page_(page).locator('[name="fileLink"]')
const send = (page: Page) => page_(page).getByTestId('support-send')
const row = (page: Page, id: number) => page.locator(`#supportTicket-${id}`)
// "the support may look at my matching", offered to a member on the map
const matchingTick = (place: Locator) => place.getByTestId('support-matching')
const ON_THE_MAP = { gmsAllowed: true, userLocation: { latitude: 49.28, longitude: 9.69 } }

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-11-27T10:00:00Z') }))

test.describe('writing', () => {
  test('says who reads the request, and sends nothing before there are a few words', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'support/write', PAGE)
    await expect(page_(page).locator('#support-creation-group-group')).toContainText(
      text('support.readBy.none'),
    )
    await words(page).fill('Hilf')
    await expect(send(page)).toBeDisabled()
    await sameElementPicture(page_(page), info, 'support-write', [address(page)])
  })

  test('files the request in the group chosen, and leads to the own requests', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'support/write', {
      ...PAGE,
      suggestedCreationGroup: GARDEN,
      createSupportTicket: ticket(4),
    })
    await expect(page_(page).locator('#support-creation-group-group')).toContainText(
      text('support.readBy.group', { group: 'Gemeinschaftsgarten' }),
    )
    await words(page).fill('Wie lade ich ein Bild hoch?')
    graphql.answer(tickets([ticket(4)]))
    await send(page).click()
    await expect(page.getByText(text('support.sent'))).toBeVisible()
    await expect(page).toHaveURL(/\/support\/my-requests$/)
    expect(graphql.sentFor('createSupportTicket').map((sent) => sent.variables)).toEqual([
      {
        text: 'Wie lade ich ein Bild hoch?',
        creationGroupId: 1,
        matchingVisible: false,
      },
    ])
    await expect(row(page, 4)).toBeVisible()
  })

  test('lets the support look at the matching only where the member ticks it', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(
      page,
      graphql,
      'support/write',
      { ...PAGE, createSupportTicket: ticket(4, { matchingVisible: true }) },
      bibi(ON_THE_MAP),
    )
    await expect(matchingTick(page_(page))).not.toBeChecked()
    await sameElementPicture(page_(page), info, 'support-write-matching', [address(page)])
    await words(page).fill('Warum findet mich niemand?')
    await page_(page).getByText(text('support.matching.label')).click()
    await expect(matchingTick(page_(page))).toBeChecked()
    graphql.answer(tickets([ticket(4, { matchingVisible: true })]))
    await send(page).click()
    await expect(matchingTick(row(page, 4))).toBeChecked()
    expect(graphql.sentFor('createSupportTicket').map((sent) => sent.variables)).toEqual([
      {
        text: 'Warum findet mich niemand?',
        creationGroupId: null,
        matchingVisible: true,
      },
    ])
  })

  test('takes a picture with the request, chosen or pasted, until it is taken off', async ({
    page,
    graphql,
  }) => {
    const sent = ticket(4, { image: picture(1) })
    await enterWallet(page, graphql, 'support/write', {
      ...PAGE,
      createSupportTicket: () => {
        graphql.answer(tickets([sent]))
        return sent
      },
      supportTicketImage: FACE,
    })
    const attached = page_(page).getByTestId('chat-compose-attached')
    await words(page).fill('Was sehe ich hier?')
    await page_(page).getByTestId('attach-picture').setInputFiles(CHOSEN_PICTURE)
    await expect(attached.locator('canvas')).toBeVisible()
    await attached.getByTestId('chat-compose-attached-remove').click()
    await expect(attached).toHaveCount(0)

    await pastePicture(words(page))
    await expect(attached.locator('canvas')).toBeVisible()
    await send(page).click()
    await expect(row(page, 4).getByTestId('chat-bubble-image')).toBeVisible()
    expect(graphql.sentFor('createSupportTicket').map((sent) => sent.variables)).toEqual([
      {
        text: 'Was sehe ich hier?',
        creationGroupId: null,
        matchingVisible: false,
        image: SENT_PICTURE,
      },
    ])
  })

  test('takes a link to a file, which goes under the words', async ({ page, graphql }, info) => {
    const sent = ticket(4, { text: `Mein Bildschirm:\n${FILE}` })
    await enterWallet(page, graphql, 'support/write', {
      ...PAGE,
      createSupportTicket: () => {
        graphql.answer(tickets([sent]))
        return sent
      },
    })
    await words(page).fill('Mein Bildschirm:')
    await expect(link(page)).toHaveCount(0)
    await page_(page).getByTestId('attach-file').click()
    const hint = page.getByTestId('chat-compose-file-hint')
    await expect(hint).toContainText(text('fileTransfer.stepField'))
    await closeFileHint(page, page_(page))
    await link(page).fill('meine Datei')
    await link(page).blur()
    await expect(page_(page)).toContainText(text('form.validation.fileLink'))
    await expect(send(page)).toBeDisabled()
    await sameElementPicture(page_(page), info, 'support-write-file', [address(page)])
    await link(page).fill(` ${FILE} `)
    // the button sends, not Enter after the link
    await link(page).press('Enter')
    await expect(link(page)).toHaveValue(` ${FILE} `)
    await send(page).click()
    await expect(row(page, 4).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    expect(graphql.sentFor('createSupportTicket').map((sent) => sent.variables)).toEqual([
      { text: sent.text, creationGroupId: null, matchingVisible: false },
    ])
  })

  test('takes no more words than the server keeps, a link among them', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'support/write', PAGE)
    await words(page).fill('a'.repeat(5000))
    await expect(send(page)).toBeEnabled()
    await page_(page).getByTestId('attach-file').click()
    await closeFileHint(page, page_(page))
    await link(page).fill(FILE)
    await expect(send(page)).toBeDisabled()
    await words(page).fill('a'.repeat(5000 - FILE.length - 1))
    await expect(send(page)).toBeEnabled()
  })

  test('says where a picture cannot be opened, or is not taken, and keeps the words', async ({
    page,
    graphql,
  }) => {
    await enterWallet(page, graphql, 'support/write', {
      ...PAGE,
      createSupportTicket: new Failure('CHAT_IMAGE_NOT_ACCEPTED: SIZE'),
    })
    await words(page).fill('Was sehe ich hier?')
    const picker = page_(page).getByTestId('attach-picture')
    await picker.setInputFiles({ ...CHOSEN_PICTURE, buffer: Buffer.from('no picture') })
    await expect(page_(page).getByTestId('attach-picture-problem')).toHaveText(
      text('chatThread.imageFormat'),
    )
    await picker.setInputFiles(CHOSEN_PICTURE)
    await expect(page_(page).getByTestId('attach-picture-problem')).toHaveCount(0)
    await send(page).click()
    await expect(page.getByText(text('chatThread.imageNotAccepted'))).toBeVisible()
    await expect(words(page)).toHaveValue('Was sehe ich hier?')
    await expect(page_(page).getByTestId('chat-compose-attached')).toBeVisible()
  })

  test('offers no such tick to a member who is not on the map', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'support/write', PAGE)
    await expect(send(page)).toBeVisible()
    await expect(matchingTick(page_(page))).toHaveCount(0)
  })

  test('waits for the group, and is sent without one where it could not be read', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old form does not wait')
    const held = Promise.withResolvers<unknown>()
    // by the tab: a page is entered only once every answer is here
    await enterWallet(page, graphql, 'support/my-requests', {
      ...PAGE,
      suggestedCreationGroup: () => held.promise,
      createSupportTicket: ticket(4),
    })
    await page_(page).locator('a[href$="/support/write"]').click()
    const group = page_(page).locator('#support-creation-group-group')
    await words(page).fill('Wie lade ich ein Bild hoch?')
    await expect(group.locator('[aria-busy="true"]')).toBeVisible()
    await expect(group.locator('.themed-select-toggle')).toHaveCount(0)
    await expect(send(page)).toBeDisabled()
    held.resolve(new Failure('kaputt'))
    await expect(group).toContainText(text('wait.failed'))
    await expect(send(page)).toBeEnabled()
    graphql.answer({ suggestedCreationGroup: GARDEN })
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await group.getByRole('button', { name: text('wait.retry') }).click()
    await expect(group.locator('.themed-select-toggle')).toContainText('Gemeinschaftsgarten')
    graphql.answer({ suggestedCreationGroup: new Failure('kaputt') })
    await page.reload()
    await expect(group).toContainText(text('wait.failed'))
    await words(page).fill('Wie lade ich ein Bild hoch?')
    graphql.answer(tickets([ticket(4)]))
    await send(page).click()
    await expect(page).toHaveURL(/\/support\/my-requests$/)
    expect(graphql.sentFor('createSupportTicket').map((sent) => sent.variables)).toEqual([
      {
        text: 'Wie lade ich ein Bild hoch?',
        creationGroupId: null,
        matchingVisible: false,
      },
    ])
  })

  test('lets no group be chosen before the suggestion is here, and is sent where there is none', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('new'), 'the new form shows a placeholder')
    const held = Promise.withResolvers<unknown>()
    await enterWallet(page, graphql, 'support/my-requests', {
      ...PAGE,
      suggestedCreationGroup: () => held.promise,
    })
    await page_(page).locator('a[href$="/support/write"]').click()
    const toggle = page_(page).locator('#support-creation-group-group .themed-select-toggle')
    await words(page).fill('Wie lade ich ein Bild hoch?')
    await expect(toggle).toBeDisabled()
    await expect(send(page)).toBeDisabled()
    held.resolve(new Failure('kaputt'))
    await expect(toggle).toBeEnabled()
    await expect(send(page)).toBeEnabled()
  })

  test('words a refusal, and keeps the words', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'support/write', {
      ...PAGE,
      createSupportTicket: new Failure('SUPPORT_TICKETS_PER_DAY_REACHED'),
    })
    await words(page).fill('Wie lade ich ein Bild hoch?')
    await send(page).click()
    await expect(page.getByText(text('support.perDayReached', { max: 10 }))).toBeVisible()
    await expect(words(page)).toHaveValue('Wie lade ich ein Bild hoch?')
  })

  test('empties the form with "Abbrechen"', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'support/write', PAGE)
    await words(page).fill('Wie lade ich ein Bild hoch?')
    const attached = page_(page).getByTestId('chat-compose-attached')
    await page_(page).getByTestId('attach-picture').setInputFiles(CHOSEN_PICTURE)
    await expect(attached.locator('canvas')).toBeVisible()
    await page_(page).getByTestId('attach-file').click()
    await closeFileHint(page, page_(page))
    await link(page).fill(FILE)
    await page_(page)
      .getByRole('button', { name: text('form.cancel') })
      .click()
    await expect(words(page)).toHaveValue('')
    await expect(attached).toHaveCount(0)
    await expect(link(page)).toHaveCount(0)
  })
})

test.describe('the own requests', () => {
  const MINE = 'support/my-requests'

  test('show number, date, group and words, and ask back in red', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([
        ticket(3, { status: 'IN_PROGRESS' }),
        ticket(2, { status: 'CLOSED', creationGroupTag: null, creationGroupName: null }),
        ticket(1, { status: 'DELETED' }),
      ]),
    })
    await expect(row(page, 3).getByTestId('support-ticket-number')).toHaveText(
      text('support.number', { number: 3 }),
    )
    await expect(row(page, 3).getByTestId('support-answer-question')).toContainText(
      text('support.answerQuestion'),
    )
    await expect(row(page, 2)).toContainText(text('contribution.creationGroup.none'))
    await expect(row(page, 2).getByTestId('support-ticket-done')).toHaveCount(0)
    await expect(row(page, 1).getByTestId('support-ticket-chat')).toHaveCount(0)
    await sameElementPicture(page_(page), info, 'support-my-requests', [address(page)])
  })

  test('show a link to files as a card, in the request as in its thread', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'support/my-requests', {
      ...PAGE,
      ...tickets([ticket(4, { text: `Mein Bildschirm:\n${FILE}` })]),
      listSupportTicketMessages: [message(1, `Bitte ausfüllen: ${FILE}`)],
    })
    await expect(row(page, 4).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    await row(page, 4).getByTestId('support-ticket-chat').click()
    await expect(row(page, 4).getByTestId('chat-file-card')).toHaveCount(2)
    await sameElementPicture(row(page, 4), info, 'support-ticket-file', [address(page)])
  })

  test('show the pictures of the request and its thread, and one large', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(4, { image: picture(1) })]),
        listSupportTicketMessages: [
          message(1, 'So sieht es bei **mir** aus.', { image: picture(2) }),
          message(2, '', { ...OWN, image: picture(3) }),
        ],
        supportTicketImage: FACE,
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 4).getByTestId('support-ticket-chat').click()
    const shown = row(page, 4).getByTestId('chat-bubble-image-picture')
    await expect(shown).toHaveCount(3)
    for (const one of await shown.all()) {
      await one.scrollIntoViewIfNeeded()
      await expect(one).toHaveAttribute('src', /^(blob|data):/)
    }
    // no words, no empty line for them
    await expect(row(page, 4).getByTestId('message')).toHaveCount(1)
    // on a phone as well: no picture widens the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await sameElementPicture(row(page, 4), info, 'support-ticket-pictures', [address(page)])

    await row(page, 4).getByTestId('chat-bubble-image').nth(1).click()
    const view = page.getByRole('dialog', {
      name: text('chatThread.imageViewTitle', { name: 'mona' }),
    })
    await expect(view.getByTestId('chat-image-view-picture')).toBeVisible()
    await expect(view.locator('strong')).toHaveText('mir')
    // open: from here on Escape is its own
    await expect(view.getByTestId('chat-image-view-close')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(view).toBeHidden()
    // each once; two in sight at a time are asked for at a time
    expect(
      graphql
        .sentFor('supportTicketImage')
        .map((sent) => sent.variables.imageUuid)
        .sort(),
    ).toEqual([1, 2, 3].map((last) => picture(last).imageUuid))
  })

  test('say so where a picture is not there', async ({ page, graphql }) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(4, { image: picture(1) })]),
      supportTicketImage: null,
    })
    await expect(row(page, 4).getByTestId('chat-bubble-image-missing')).toHaveText(
      text('chatThread.imageMissing'),
    )
  })

  test('say so in the large view, where a picture that could not be read is not there', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), "the chat's view keeps its quiet surface")
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(4, { image: picture(1) })]),
      supportTicketImage: new Failure('kaputt'),
    })
    await expect.poll(() => graphql.sentFor('supportTicketImage').length).toBe(1)
    await settled(page)
    graphql.answer({ supportTicketImage: null })
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await row(page, 4).getByTestId('chat-bubble-image').click()
    await expect(page.getByTestId('chat-image-view')).toContainText(text('chatThread.imageMissing'))
  })

  test('say so in the large view, where a picture could not be read, and ask again', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), "the chat's view keeps its quiet surface")
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(4, { image: picture(1) })]),
      supportTicketImage: new Failure('kaputt'),
    })
    await expect.poll(() => graphql.sentFor('supportTicketImage').length).toBe(1)
    await settled(page)
    await page.clock.fastForward(1000)
    await row(page, 4).getByTestId('chat-bubble-image').click()
    const view = page.getByTestId('chat-image-view')
    await expect(view).toContainText(text('wait.failed'))
    graphql.answer({ supportTicketImage: FACE })
    await page.clock.fastForward(1000)
    await view.getByRole('button', { name: text('wait.retry') }).click()
    await expect(view.getByTestId('chat-image-view-picture')).toBeVisible()
  })

  test('take no other picture while a reply is on its way: it would be lost with it', async ({
    page,
    graphql,
  }) => {
    const held = Promise.withResolvers<unknown>()
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(3)]),
        listSupportTicketMessages: [],
        createSupportTicketMessage: () => held.promise,
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByTestId('support-ticket-chat').click()
    const picker = row(page, 3).getByTestId('attach-picture')
    await row(page, 3).locator('textarea').fill('Moment, ich schaue nach.')
    await row(page, 3)
      .getByRole('button', { name: text('form.reply') })
      .click()
    await expect(picker).toBeDisabled()
    held.resolve(message(2, 'Moment, ich schaue nach.', OWN))
    await expect(picker).toBeEnabled()
  })

  test('take a link to a file with a reply, under its words', async ({ page, graphql }) => {
    const thread = [message(1, 'Welcher Bildschirm?')]
    const reply = message(2, `Dieser:\n${FILE}`, OWN)
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(3)]),
        listSupportTicketMessages: () => thread,
        createSupportTicketMessage: () => {
          thread.push(reply)
          return reply
        },
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByTestId('support-ticket-chat').click()
    await row(page, 3).locator('textarea').fill('Dieser:')
    await row(page, 3).getByTestId('attach-file').click()
    await expect(page.getByTestId('chat-compose-file-hint')).toContainText(
      text('fileTransfer.stepField'),
    )
    await closeFileHint(page, row(page, 3))
    await link(page).fill(FILE)
    await row(page, 3)
      .getByRole('button', { name: text('form.reply') })
      .click()
    await expect(row(page, 3).getByTestId('chat-file-card')).toHaveAttribute('href', FILE)
    await expect(link(page)).toHaveCount(0)
    expect(graphql.sentFor('createSupportTicketMessage').map((sent) => sent.variables)).toEqual([
      { supportTicketId: 3, message: `Dieser:\n${FILE}`, image: null },
    ])
  })

  test('take a reply that is a picture and no words', async ({ page, graphql }) => {
    const thread = [message(1, 'Welches Bild?')]
    const reply = message(2, '', { ...OWN, image: picture(2) })
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(3)]),
        listSupportTicketMessages: () => thread,
        createSupportTicketMessage: () => {
          thread.push(reply)
          return reply
        },
        supportTicketImage: FACE,
      },
      bibi({ alias: 'bibi' }),
    )
    await row(page, 3).getByTestId('support-ticket-chat').click()
    const answer = row(page, 3).getByRole('button', { name: text('form.reply') })
    await expect(answer).toBeDisabled()
    await row(page, 3).getByTestId('attach-picture').setInputFiles(CHOSEN_PICTURE)
    await answer.click()
    await expect(row(page, 3).getByTestId('chat-bubble-image')).toBeVisible()
    await expect(row(page, 3).getByTestId('chat-compose-attached')).toHaveCount(0)
    expect(graphql.sentFor('createSupportTicketMessage').map((sent) => sent.variables)).toEqual([
      { supportTicketId: 3, message: '', image: SENT_PICTURE },
    ])
  })

  test('say so where there are none', async ({ page, graphql }) => {
    await enterWallet(page, graphql, MINE, PAGE)
    await expect(page_(page).getByTestId('support-no-requests')).toHaveText(
      text('support.noRequests'),
    )
  })

  test('say so where they could not be read', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      listSupportTickets: new Failure('kaputt'),
    })
    if (info.project.name.startsWith('old')) {
      await expect(page_(page).getByTestId('support-list-failed')).toHaveText(
        text('support.failed'),
      )
      return
    }
    await expect(page_(page)).toContainText(text('wait.failed'))
    await expect(page_(page).locator('[aria-busy="true"]')).toHaveCount(0)
    graphql.answer(tickets([ticket(3)]))
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await page_(page)
      .getByRole('button', { name: text('wait.retry') })
      .click()
    await expect(row(page, 3)).toBeVisible()
  })

  test('open the thread when asked, and take the member reply', async ({ page, graphql }, info) => {
    const thread = [
      message(1, 'Welches Bild?'),
      message(2, '\nGemeinschaftsgarten', { type: 'REASSIGNED' }),
    ]
    const reply = message(3, 'Mein Profilbild.', { userAlias: 'bibi', userAvatarColorIndex: null })
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(3, { status: 'IN_PROGRESS' })]),
        // the thread as the server holds it: with the reply, once it is written
        listSupportTicketMessages: () => thread,
        createSupportTicketMessage: () => {
          thread.push(reply)
          return reply
        },
      },
      bibi({ alias: 'bibi' }),
    )
    expect(graphql.sentFor('listSupportTicketMessages')).toHaveLength(0)
    await row(page, 3).getByTestId('support-ticket-chat').click()
    const shown = row(page, 3).locator('.contribution-messages-list')
    await expect(shown.getByTestId('moderator')).toHaveText(text('community.moderator'))
    await expect(shown.getByTestId('reassigned-by')).toHaveText(
      text('support.reassignedBy', { name: 'mona' }),
    )
    await expect(shown.getByTestId('reassigned-from-to')).toHaveText(
      text('support.reassignedFromTo', {
        from: text('contribution.creationGroup.none'),
        to: 'Gemeinschaftsgarten',
      }),
    )
    await sameElementPicture(row(page, 3), info, 'support-thread', [address(page)])
    await shown.locator('textarea').fill('Mein Profilbild.')
    await shown.getByRole('button', { name: text('form.reply') }).click()
    await expect(shown).toContainText('Mein Profilbild.')
    expect(graphql.sentFor('createSupportTicketMessage').map((sent) => sent.variables)).toEqual([
      { supportTicketId: 3, message: 'Mein Profilbild.', image: null },
    ])
  })

  test('show the face the moderator shows', async ({ page, graphql }, info) => {
    const ref = { gradidoID: MONA.userGradidoID, communityUuid: MONA.userCommunityUuid }
    const avatarUpdatedAt = '2026-11-01T08:00:00.000Z'
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(3, { status: 'IN_PROGRESS' })]),
      listSupportTicketMessages: [
        message(1, 'Welches Bild?', { userAvatarUpdatedAt: avatarUpdatedAt }),
      ],
      memberAvatars: [{ ...ref, avatar: FACE, avatarUpdatedAt }],
    })
    await row(page, 3).getByTestId('support-ticket-chat').click()
    await expect(row(page, 3).locator('.is-moderator .app-avatar img')).toHaveAttribute(
      'src',
      `data:image/jpeg;base64,${FACE}`,
    )
    await sameElementPicture(row(page, 3), info, 'support-thread-face', [address(page)])
    expect(graphql.sentFor('memberAvatars').map((sent) => sent.variables)).toEqual([
      { refs: [ref] },
    ])
  })

  test('let the look at the matching be taken back, until they are closed', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(3, { matchingVisible: true }), ticket(2, { status: 'CLOSED' })]),
      setSupportTicketMatchingVisible: false,
    })
    await expect(matchingTick(row(page, 2))).toHaveCount(0)
    await expect(matchingTick(row(page, 3))).toBeChecked()
    await sameElementPicture(row(page, 3), info, 'support-row-matching', [address(page)])
    graphql.answer(tickets([ticket(3), ticket(2, { status: 'CLOSED' })]))
    await matchingTick(row(page, 3)).click()
    await expect
      .poll(() => graphql.sentFor('setSupportTicketMatchingVisible').map((sent) => sent.variables))
      .toEqual([{ supportTicketId: 3, matchingVisible: false }])
    // not on the map, and no longer ticked: nothing left to take back
    await expect(matchingTick(row(page, 3))).toHaveCount(0)
  })

  test('keep the tick as pressed last while an older list is still on its way', async ({
    page,
    graphql,
  }) => {
    await enterWallet(
      page,
      graphql,
      MINE,
      {
        ...PAGE,
        ...tickets([ticket(3)]),
        setSupportTicketMatchingVisible: ({ matchingVisible }: { matchingVisible: boolean }) =>
          matchingVisible,
      },
      bibi(ON_THE_MAP),
    )
    const written = () => graphql.sentFor('setSupportTicketMatchingVisible').length
    const read = () => graphql.sentFor('listSupportTickets').length
    const older = Promise.withResolvers<unknown>()
    graphql.answer({ listSupportTickets: () => older.promise })
    const before = read()
    await matchingTick(row(page, 3)).click()
    await expect.poll(read).toBe(before + 1)
    graphql.answer(tickets([ticket(3)]))
    await matchingTick(row(page, 3)).click()
    await expect.poll(written).toBe(2)
    await expect.poll(read).toBe(before + 2)
    // the list read after the first press: ticked
    older.resolve(tickets([ticket(3, { matchingVisible: true })]).listSupportTickets)
    await settled(page)
    await expect(matchingTick(row(page, 3))).not.toBeChecked()
  })

  test('keep the tick where the server does not take the change', async ({ page, graphql }) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(3, { matchingVisible: true })]),
      setSupportTicketMatchingVisible: new Failure('SUPPORT_TICKET_NOT_STORED'),
    })
    await matchingTick(row(page, 3)).click()
    await expect(page.getByText(text('support.failed'))).toBeVisible()
    await expect(matchingTick(row(page, 3))).toBeChecked()
  })

  test('are closed with "Erledigt, danke"', async ({ page, graphql }) => {
    await enterWallet(page, graphql, MINE, {
      ...PAGE,
      ...tickets([ticket(3)]),
      closeSupportTicket: true,
    })
    await row(page, 3).getByTestId('support-ticket-done').click()
    await expect(page.getByText(text('support.closed'))).toBeVisible()
    await expect(row(page, 3).getByTestId('support-ticket-done')).toHaveCount(0)
    expect(graphql.sentFor('closeSupportTicket').map((sent) => sent.variables)).toEqual([
      { supportTicketId: 3 },
    ])
  })

  test('are turned page by page', async ({ page, graphql }) => {
    await enterWallet(page, graphql, MINE, { ...PAGE, ...tickets([ticket(3)], 30) })
    await page_(page).getByRole('menuitem', { name: '2' }).click()
    await expect(page).toHaveURL(/\/support\/my-requests\/2$/)
    await expect
      .poll(() => graphql.sentFor('listSupportTickets').at(-1)?.variables)
      .toEqual({ currentPage: 2, pageSize: 25 })
  })
})

test.describe('the information', () => {
  const STAFF = {
    searchAdminUsers: {
      userCount: 4,
      userList: [
        {
          alias: 'zora',
          role: 'ADMIN',
          visibleCreationGroups: [],
          seesAllCreationGroups: true,
          seesUntagged: true,
        },
        {
          alias: 'anna',
          role: 'ADMIN',
          visibleCreationGroups: [],
          seesAllCreationGroups: true,
          seesUntagged: true,
        },
        {
          alias: 'mona',
          role: 'MODERATOR',
          visibleCreationGroups: ['garten'],
          seesAllCreationGroups: false,
          seesUntagged: true,
        },
        {
          alias: 'kim',
          role: 'MODERATOR_AI',
          visibleCreationGroups: [],
          seesAllCreationGroups: true,
          seesUntagged: true,
        },
      ],
    },
    creationGroups: [GARDEN, { id: 2, tag: 'chor', name: null }],
  }

  test('keeps the way to the support where the rest could not be read', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old page says it in a toast')
    await enterWallet(page, graphql, 'support/information', {
      ...PAGE,
      ...STAFF,
      searchAdminUsers: new Failure('kaputt'),
    })
    const facts = page_(page).locator('.info-statistic')
    await expect(facts).toContainText(text('wait.failed'))
    await expect(facts.locator('a[href^="mailto:"]')).toBeVisible()
    graphql.answer(STAFF)
    // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
    await page.clock.fastForward(1000)
    await facts.getByRole('button', { name: text('wait.retry') }).click()
    await expect(facts.locator('ul').first()).toHaveText('annazora')
  })

  test('names the community, who administers and moderates it, and its support', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'support/information', { ...PAGE, ...STAFF })
    const facts = page_(page).locator('.info-statistic')
    await expect(facts.locator('ul').first()).toHaveText(['anna', 'zora'].join(''))
    await expect(facts).toContainText('#chor')
    await expect(facts).toContainText(text('community.noModerators'))
    await expect(facts).toContainText(text('community.moderatorsUntagged'))
    await expect(facts).toContainText(text('community.moderatorsAllGroups'))
    // the community's address names the wallet's port as well
    await sameElementPicture(page_(page), info, 'support-information', [
      address(page),
      facts.locator('a').first(),
    ])
  })

  test('is where its old address leads', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'information', { ...PAGE, ...STAFF })
    await expect(page).toHaveURL(/\/support\/information$/)
  })
})

test('leads an unknown tab to writing', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'support/whatever', PAGE)
  await expect(page).toHaveURL(/\/support\/write$/)
})
