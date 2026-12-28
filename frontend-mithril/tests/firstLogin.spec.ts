// AI-GENERATED — not an architecture reference
// The windows of the first logins: the address past its 24 hours, the name the system built, the
// invitation onto the map after an event link, the first creation -- one at a time, in that order.
import type { Page } from '@playwright/test'
import { expect, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const named = bibi({ alias: 'bibi' })
const ASKS_FOR_THE_NAME = {
  aliasStatus: { changesLeft: 3, nextChangeAt: null, ownAliases: ['bibi'], aliasSettled: false },
}
// the first creation would open: the windows before it hold it back
const FIRST_CREATION_DUE = {
  firstCreationStatus: {
    state: 'NONE',
    eligible: true,
    message: null,
    entries: [],
    skippedBefore: false,
    referrerAlias: null,
    functionTestsEnabled: false,
    testRunsLeft: null,
    isFirstCreationSigner: null,
  },
}

const nameWindow = (page: Page) => page.getByTestId('alias-first-choice')
const nameField = (page: Page) => nameWindow(page).locator('input')
// the new wallet says it as the settings do
const taken = (project: string) =>
  project.startsWith('old')
    ? text('settings.username.first-taken')
    : text('form.validation.username-unique')
const reminder = (page: Page) => page.getByTestId('email-confirmation-reminder')
const invitation = (page: Page) => page.getByTestId('event-matching-home-invitation')
const firstCreation = (page: Page) => page.getByTestId('first-creation')
const content = (window: ReturnType<typeof nameWindow>) => window.locator('.modal-content')

test.describe('the name the system built', () => {
  test('is offered to keep, with the address it makes', async ({ page, graphql }, info) => {
    await enterWallet(page, graphql, 'overview', ASKS_FOR_THE_NAME, named)
    await expect(nameWindow(page)).toBeVisible()
    await expect(nameWindow(page).getByTestId('alias-proposal')).toHaveText('bibi')
    await expect(nameWindow(page)).toContainText(text('settings.username.first-title'))
    await sameElementPicture(content(nameWindow(page)), info, 'alias-first-choice', [
      // the port of the server, one per wallet
      nameWindow(page).locator('.alias-address'),
    ])
  })

  test('is kept, and the window goes', async ({ page, graphql }) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      {
        ...ASKS_FOR_THE_NAME,
        // settled only once the name is kept: the old wallet asks for the state after the overview
        // is drawn, and a settled answer before the click would shut the window under it
        adoptAlias: () => {
          graphql.answer({ aliasStatus: { ...ASKS_FOR_THE_NAME.aliasStatus, aliasSettled: true } })
          return true
        },
      },
      named,
    )
    await nameWindow(page).getByTestId('alias-first-keep').click()
    await expect(nameWindow(page)).toBeHidden()
    expect(graphql.sentFor('adoptAlias')).toHaveLength(1)
  })

  test('takes a reserved word for no name, without asking the server', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet asks, and is told it is taken')
    await page.clock.install()
    await enterWallet(
      page,
      graphql,
      'overview',
      { ...ASKS_FOR_THE_NAME, checkUsername: true },
      named,
    )
    await nameWindow(page).getByTestId('alias-first-other').click()
    await nameField(page).fill('admin')
    await nameField(page).blur()
    await expect(nameWindow(page)).toContainText(text('form.validation.username-unique'))
    await expect(nameWindow(page).getByTestId('alias-first-save')).toBeDisabled()
    // past the pause after which a name is asked about
    await page.clock.runFor(500)
    await settled(page)
    expect(graphql.sentFor('checkUsername')).toHaveLength(0)
  })

  test('is offered as well to a member who stays signed in', async ({ page, graphql }) => {
    // the sign-in keeps a lite token beside the full one: the session is still a full one
    await enterWallet(
      page,
      graphql,
      'overview',
      ASKS_FOR_THE_NAME,
      bibi({ alias: 'bibi', liteToken: 'lite_bibi' }),
    )
    await expect(nameWindow(page)).toBeVisible()
  })

  test('is saved with Enter once it is free, and only then', async ({ page, graphql }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet saves by the button only')
    let answer: ((value: unknown) => void) | undefined
    await enterWallet(
      page,
      graphql,
      'overview',
      {
        ...ASKS_FOR_THE_NAME,
        checkUsername: ({ username }: { username: string }) => username !== 'taken',
        updateUserInfos: () => new Promise((resolve) => (answer = resolve)),
      },
      named,
    )
    await nameWindow(page).getByTestId('alias-first-other').click()
    const field = nameField(page)
    await field.fill('taken')
    await expect(nameWindow(page)).toContainText(taken(info.project.name))
    await field.press('Enter')
    await field.fill('bibiblocksberg')
    await expect(nameWindow(page)).toContainText(text('settings.username.first-free'))
    await field.press('Enter')
    // the answer is held back: a second Enter meets the locked button
    await expect(nameWindow(page).getByTestId('alias-first-save')).toBeDisabled()
    await field.press('Enter')
    // the mock has the request, and with it the answer's resolver
    await expect.poll(() => graphql.sentFor('updateUserInfos').length).toBe(1)
    answer?.(true)
    await expect(nameWindow(page)).toBeHidden()
    // the taken name went nowhere, and the free one once
    expect(graphql.sentFor('updateUserInfos').map((sent) => sent.variables)).toEqual([
      expect.objectContaining({ alias: 'bibiblocksberg' }),
    ])
  })

  test('is replaced in the QR code of the page below as well', async ({ page, graphql }) => {
    await enterWallet(
      page,
      graphql,
      'my-gradido-card',
      { ...ASKS_FOR_THE_NAME, checkUsername: true, updateUserInfos: true },
      named,
    )
    const code = page.getByTestId('own-code-picture')
    const before = await code.getAttribute('src')
    await nameWindow(page).getByTestId('alias-first-other').click()
    await nameField(page).fill('bibiblocksberg')
    await nameWindow(page).getByTestId('alias-first-save').click()
    await expect(nameWindow(page)).toBeHidden()
    await expect(code).not.toHaveAttribute('src', before ?? '')
  })

  test('is replaced by one that is free, and the window goes', async ({ page, graphql }, info) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      {
        ...ASKS_FOR_THE_NAME,
        checkUsername: ({ username }: { username: string }) => username !== 'taken',
        updateUserInfos: true,
      },
      named,
    )
    await nameWindow(page).getByTestId('alias-first-other').click()
    const field = nameField(page)
    await expect(field).toHaveValue('bibi')
    const save = nameWindow(page).getByTestId('alias-first-save')
    await expect(save).toBeDisabled()

    await field.fill('ab')
    await field.blur()
    // the old wallet has one sentence for every rule broken
    await expect(nameWindow(page)).toContainText(
      info.project.name.startsWith('old')
        ? text('settings.username.first-invalid')
        : text('form.validation.minLength', { fieldName: text('form.username'), min: 3 }),
    )
    await expect(save).toBeDisabled()

    await field.fill('taken')
    await expect(nameWindow(page)).toContainText(taken(info.project.name))
    await expect(save).toBeDisabled()

    await field.fill('bibiblocksberg')
    await expect(nameWindow(page)).toContainText(text('settings.username.first-free'))
    graphql.answer({ aliasStatus: { ...ASKS_FOR_THE_NAME.aliasStatus, aliasSettled: true } })
    await save.click()
    await expect(nameWindow(page)).toBeHidden()
    expect(graphql.sentFor('updateUserInfos').at(-1)?.variables).toMatchObject({
      alias: 'bibiblocksberg',
    })
    // one question for the word typed, not one for each letter
    expect(
      graphql.sentFor('checkUsername').filter(({ variables }) => variables.username === 'taken'),
    ).toHaveLength(1)
  })

  test('goes back to the proposal', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', ASKS_FOR_THE_NAME, named)
    await nameWindow(page).getByTestId('alias-first-other').click()
    await nameWindow(page)
      .getByRole('button', { name: text('settings.username.first-back') })
      .click()
    await expect(nameWindow(page).getByTestId('alias-proposal')).toHaveText('bibi')
  })

  test('is left open by closing the window', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', ASKS_FOR_THE_NAME, named)
    // a window takes Escape once the focus is in it: the old wallet's only after its fade
    await expect
      .poll(() => nameWindow(page).evaluate((window) => window.contains(document.activeElement)))
      .toBe(true)
    await page.keyboard.press('Escape')
    await expect(nameWindow(page)).toBeHidden()
    await settled(page)
    expect(graphql.sentFor('adoptAlias')).toHaveLength(0)
  })

  test('stands not over the settings, where the name is changed', async ({ page, graphql }) => {
    // the old wallet's settings ask whether the name shown there is free
    await enterWallet(
      page,
      graphql,
      'settings',
      { ...ASKS_FOR_THE_NAME, checkUsername: true },
      named,
    )
    await expect(page.locator('.main-page')).toBeVisible()
    await settled(page)
    await expect(nameWindow(page)).toBeHidden()
  })

  test('comes before the first creation, which follows it', async ({ page, graphql }) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      { ...ASKS_FOR_THE_NAME, ...FIRST_CREATION_DUE, adoptAlias: true },
      named,
    )
    await expect(nameWindow(page)).toBeVisible()
    await settled(page)
    await expect(firstCreation(page)).toBeHidden()
    graphql.answer({ aliasStatus: { ...ASKS_FOR_THE_NAME.aliasStatus, aliasSettled: true } })
    await nameWindow(page).getByTestId('alias-first-keep').click()
    await expect(firstCreation(page)).toBeVisible()
    await expect(nameWindow(page)).toBeHidden()
  })
})

test.describe('the address past its 24 hours', () => {
  // the account was made two days ago, its address never confirmed
  const overdue = bibi({
    alias: 'bibi',
    emailChecked: false,
    createdAt: '2026-11-25T10:00:00.000Z',
  })
  test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-11-27T10:00:00Z') }))

  test('asks for the confirmation, before every other window, and cannot be closed', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'overview', { ...ASKS_FOR_THE_NAME }, overdue)
    await expect(reminder(page)).toBeVisible()
    await expect(reminder(page).getByTestId('email-confirmation-overdue')).toHaveText(
      text('emailConfirmation.overdue'),
    )
    await expect(nameWindow(page)).toBeHidden()
    // no strip beside it: the window says it
    await expect(page.getByTestId('email-confirmation-strip')).toBeHidden()
    await sameElementPicture(content(reminder(page)), info, 'email-confirmation-reminder')
    await page.keyboard.press('Escape')
    await page.mouse.click(5, 5)
    await expect(reminder(page)).toBeVisible()
  })

  test('sends the mail again, and says so', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', { resendConfirmationEmail: true }, overdue)
    await reminder(page).getByTestId('email-confirmation-resend').click()
    await expect(reminder(page).getByTestId('email-confirmation-resent')).toHaveText(
      text('emailConfirmation.resent'),
    )
    expect(graphql.sentFor('resendConfirmationEmail')).toHaveLength(1)
  })

  test('leads to the address, where it does not stand', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', { checkUsername: true }, overdue)
    await reminder(page).getByTestId('email-confirmation-change-address').click()
    await expect(page).toHaveURL(/\/settings\/account$/)
    await settled(page)
    await expect(reminder(page)).toBeHidden()
  })

  test('leads to the support, where it does not stand', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', {}, overdue)
    await reminder(page).getByTestId('email-confirmation-support').click()
    await expect(page).toHaveURL(/\/support\/write$/)
    await settled(page)
    await expect(reminder(page)).toBeHidden()
  })
})

test.describe('the invitation onto the map after an event link', () => {
  const ARRIVED = { eventMatchingArrival: 'Kongress Frequency Healing' }

  test('comes after the name, with the words of the link', async ({ page, graphql }, info) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      { ...ASKS_FOR_THE_NAME, ...ARRIVED, adoptAlias: true, settleEventMatchingArrival: true },
      named,
    )
    await expect(nameWindow(page)).toBeVisible()
    await settled(page)
    await expect(invitation(page)).toBeHidden()
    graphql.answer({ aliasStatus: { ...ASKS_FOR_THE_NAME.aliasStatus, aliasSettled: true } })
    await nameWindow(page).getByTestId('alias-first-keep').click()
    await expect(invitation(page).getByTestId('event-matching-home-text')).toHaveText(
      text('eventMatching.home.text', {
        sentence: `${text('matching.type.interesse.prefix')} Kongress Frequency Healing`,
      }),
    )
    await sameElementPicture(content(invitation(page)), info, 'event-matching-home-invitation')
    // it had the screen: the account forgets it
    await expect.poll(() => graphql.sentFor('settleEventMatchingArrival').length).toBe(1)
  })

  test('closes on "later", and the first creation waits for the next start', async ({
    page,
    graphql,
  }) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      { ...ARRIVED, ...FIRST_CREATION_DUE, settleEventMatchingArrival: true },
      named,
    )
    await invitation(page).getByTestId('event-matching-home-later').click()
    await expect(invitation(page)).toBeHidden()
    await expect(page.locator('.main-page')).toBeVisible()
    await settled(page)
    await expect(firstCreation(page)).toBeHidden()
  })

  test('leads to the home on the map, with "findable" switched on', async ({ page, graphql }) => {
    await enterWallet(
      page,
      graphql,
      'overview',
      { ...ARRIVED, settleEventMatchingArrival: true },
      named,
    )
    await invitation(page).getByTestId('event-matching-home-show-me').click()
    await expect(page).toHaveURL(/\/matching\/position\?findable=yes$/)
    await settled(page)
    await expect(invitation(page)).toBeHidden()
  })

  test('invites nobody where the account names no link', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', FIRST_CREATION_DUE, named)
    await expect(firstCreation(page)).toBeVisible()
    await settled(page)
    await expect(invitation(page)).toBeHidden()
  })
})
