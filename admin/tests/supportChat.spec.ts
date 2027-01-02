// AI-GENERATED — not an architecture reference
import type { Page } from '@playwright/test'
import de from '../src/locales/de.json' with { type: 'json' }
import { chatMessage, resumedChat } from './fixtures/aiChat'
import { contributionList, groups, listedContribution } from './fixtures/contributions'
import { type Answer, expect, settled, test } from './fixtures/graphql'
import { moderator, signedInAnswers, signIn } from './fixtures/signIn'
import { listedTicket, ticketList, ticketMessage } from './fixtures/supportTickets'

// Crea's chat on the support page (Support-Anfragen C1).
const LETTER =
  '=== ANTWORT ===\nLiebe Ramona,\n\n[Wenn erledigt: Es ist gelöscht.]\n\n[SIGNATUR]\n=== FÜR DICH ===\n- Sieh im Konto nach.\n- Frag vorher.'
const SIGNED = 'Liebe Ramona,\n\n[Wenn erledigt: Es ist gelöscht.]\n\nLiebe Grüße\nPeter'

const answers = (who = moderator): Record<string, Answer> => ({
  ...signedInAnswers(who),
  ...resumedChat,
  adminListSupportTickets: ticketList([listedTicket(1, 1), listedTicket(2, 2)]),
  adminCountOpenSupportTickets: {
    forModeration: 2,
    forMember: 0,
    onResubmission: 0,
    elsewhere: 0,
    elsewhereOnResubmission: 0,
    off: false,
  },
  contactRefs: [],
  userRemark: null,
  adminListSupportTicketMessages: [ticketMessage(1)],
  creationGroups: groups,
  supportTicketsMenu: { active: true },
  adminListContributions: contributionList([listedContribution(1), listedContribution(2)]),
  adminOpenCreations: [],
  adminListContributionMessages: {
    __typename: 'ContributionMessageListResult',
    count: 0,
    messages: [],
  },
})

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.beforeEach(async ({ graphql }) => {
  graphql.answer(answers())
})

const openButton = (page: Page) => page.getByRole('button', { name: de.ai['chat-open'] })
const letters = (page: Page) => page.locator('.inner-container > span')
const chatField = (page: Page) =>
  page.getByPlaceholder(
    new RegExp(`^(${de.ai['support-placeholder']}|${de.ai['chat-placeholder-loading']})`),
  )
const signature = (page: Page) => page.getByRole('textbox', { name: de.ai['support-signature'] })
const openChat = async (page: Page) => {
  await signIn(page, '/support')
  await openButton(page).click()
}

test('greets in words of its own, and asks Crea nothing before the moderator does', async ({
  page,
  graphql,
}) => {
  graphql.answer({ resumeChat: [], sendMessage: chatMessage({ content: LETTER, costUsd: 0.452 }) })
  await openChat(page)

  await expect(page.getByText(de.ai['support-greeting'])).toBeVisible()
  expect(graphql.sentFor('sendMessage')).toEqual([])
  expect(graphql.sentFor('resumeChat').map(({ variables }) => variables)).toEqual([
    { kind: 'support' },
  ])

  await chatField(page).fill('Dear support')
  await chatField(page).press('Control+Enter')
  await expect(page.getByTestId('crea-cost')).toHaveText('0,45 $')
  await expect(page.getByText(de.ai['support-greeting'])).toHaveCount(0)
  expect(graphql.sentFor('sendMessage').map(({ variables }) => variables)).toEqual([
    { input: { message: 'Dear support', threadId: '', kind: 'support' } },
  ])

  // thrown away, the conversation begins with the greeting again, which costs nothing
  graphql.answer({ deleteThread: true })
  await page.getByRole('button', { name: de.ai['chat-clear'] }).click()
  await expect(page.getByText(de.ai['support-greeting'])).toBeVisible()
  expect(graphql.sentFor('sendMessage')).toHaveLength(1)
})

test("parts the letter from the hints, and copies the letter alone under the support's signature", async ({
  page,
  graphql,
}) => {
  graphql.answer({ resumeChat: [chatMessage({ content: LETTER })] })
  await openChat(page)

  // the field stands open while there is no signature, and folds up once there is one
  await expect(signature(page)).toBeVisible()
  await signature(page).fill('Liebe Grüße\nPeter')
  await signature(page).blur()
  await expect(signature(page)).toBeHidden()

  await expect(letters(page)).toHaveText(SIGNED)
  await expect(letters(page).locator('mark')).toHaveText('[Wenn erledigt: Es ist gelöscht.]')
  await expect(page.getByTestId('crea-hints').getByRole('listitem')).toHaveText([
    'Sieh im Konto nach.',
    'Frag vorher.',
  ])
  await expect(page.getByTestId('crea-cost')).toHaveText(de.ai['cost-unknown'])

  await page.getByRole('button', { name: de['copy-to-clipboard'] }).click()
  await expect(page.getByRole('alert')).toContainText(de['copied-to-clipboard'])
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(SIGNED)

  // another signature than the moderation's, and this moderator's alone
  await page.reload()
  await openButton(page).click()
  await expect(letters(page)).toHaveText(SIGNED)
  expect(
    await page.evaluate(
      (id) => [
        localStorage.getItem(`crea.supportSignature.${id}`),
        localStorage.getItem('crea.moderatorSignature'),
      ],
      moderator.gradidoID,
    ),
  ).toEqual(['Liebe Grüße\nPeter', null])
})

test('shows an answer that is no letter as it is', async ({ page, graphql }) => {
  graphql.answer({ resumeChat: [chatMessage({ content: 'Das steht unter „Chat“.' })] })
  await openChat(page)
  await expect(letters(page)).toHaveText('Das steht unter „Chat“.')
  await expect(page.getByTestId('crea-hints')).toHaveCount(0)
})

test('puts the words back into the field where Crea could not be asked', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    sendMessage: chatMessage({ content: '', errorCode: 'send_failed', threadId: null }),
  })
  await openChat(page)
  await chatField(page).fill('A long request, and my thoughts')
  await chatField(page).press('Control+Enter')
  await expect(letters(page).last()).toHaveText(de.ai['error-send-failed'])
  await expect(chatField(page)).toHaveValue('A long request, and my thoughts')
})

test('takes up the letter and the words that were left with the page', async ({
  page,
  graphql,
}) => {
  const letter = Promise.withResolvers()
  graphql.answer({ sendMessage: () => letter.promise })
  await openChat(page)
  await chatField(page).fill('Dear support')
  await chatField(page).press('Control+Enter')

  // Off to another page while Crea writes, and back before she is done. Each page opens with the
  // window closed: the button is there once the page has changed.
  const base = new URL(page.url()).pathname.replace(/\/support$/, '')
  const visit = async (path: string) => {
    await page.evaluate((to) => {
      history.pushState(null, '', to)
      dispatchEvent(new PopStateEvent('popstate'))
    }, base + path)
    await expect(openButton(page)).toBeVisible()
  }
  await visit('/creation-confirm')
  await openButton(page).click()
  await visit('/support')
  await openButton(page).click()
  await expect(chatField(page)).toBeDisabled()

  const asked = () =>
    graphql.sentFor('resumeChat').filter(({ variables }) => variables.kind === 'support').length
  const before = asked()
  graphql.answer({ resumeChat: [chatMessage({ content: LETTER })] })
  letter.resolve(chatMessage({ content: LETTER }))
  await expect(letters(page)).toContainText('Liebe Ramona')
  expect(asked()).toBe(before + 1)
  expect(
    graphql.sentFor('sendMessage').filter(({ variables }) => {
      const { input } = variables as { input: { kind: string } }
      return input.kind === 'support'
    }),
  ).toHaveLength(1)

  // what is typed and not sent outlasts the page, and an emptied conversation
  await chatField(page).fill('The next request')
  await visit('/creation-confirm')
  await openButton(page).click()
  await visit('/support')
  await openButton(page).click()
  await expect(chatField(page)).toHaveValue('The next request')
  graphql.answer({ deleteThread: true })
  await page.getByRole('button', { name: de.ai['chat-clear'] }).click()
  await expect(page.getByText(de.ai['support-greeting'])).toBeVisible()
  await expect(chatField(page)).toHaveValue('The next request')
})

test('is there only for a moderator with Crea', async ({ page, graphql }) => {
  const plain = { ...moderator, role: 'MODERATOR', handlesSupportTickets: true }
  graphql.answer(answers(plain))
  await signIn(page, '/support', plain)

  await expect(page.locator('.open-creations-table')).toBeVisible()
  await expect(openButton(page)).toHaveCount(0)
  await expect(page.locator('.open-creations-table')).not.toHaveClass(/beside-crea-chat/)
  expect(graphql.sentFor('resumeChat')).toEqual([])
})

// Bernd, 02.01.2027: the button in the corner covers nothing, neither in a row nor in an opened
// one with the form below it, whose send buttons stand at the right.
for (const [path, send] of [
  ['/support', 'support-answer-and-close'],
  ['/creation-confirm', 'submit-dialog'],
] as const) {
  for (const width of [992, 1280]) {
    test(`keeps the table of ${path} clear of the button, opened too, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await signIn(page, path)
      const table = page.locator('.open-creations-table')
      await table.locator('button[aria-expanded="false"]').last().click()
      await expect(page.getByTestId(send)).toBeVisible()
      await settled(page)

      const corner = await openButton(page).evaluate(
        (button) => button.getBoundingClientRect().left,
      )
      const edges = await table
        .locator('button, a, input, textarea')
        .evaluateAll((elements) =>
          elements
            .filter((element) => element.getClientRects().length > 0)
            .map((element) => element.getBoundingClientRect().right),
        )
      expect(edges.length).toBeGreaterThan(10)
      expect(Math.max(...edges)).toBeLessThan(corner)
      // and the page is no wider for it
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0)
    })
  }
}
