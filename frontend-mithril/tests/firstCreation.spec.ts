// AI-GENERATED — not an architecture reference
// The window of the first creation: what good has the member done already? They complete
// sentences or tick one, the community reads them, and the hundred Gradido are thanks for it.
import type { Page } from '@playwright/test'
import { expect, Failure, holdClock, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet, WALLET } from './fixtures/wallet'

const status = (more = {}) => ({
  state: 'NONE',
  eligible: true,
  message: null,
  entries: [],
  skippedBefore: false,
  referrerAlias: null,
  functionTestsEnabled: false,
  testRunsLeft: null,
  isFirstCreationSigner: null,
  ...more,
})
const DUE = { firstCreationStatus: status() }
const MESSAGE = 'Liebe Bibi, willkommen! Die Gemeinschaft dankt Dir.'
const done = (memos: string[], more = {}) =>
  status({
    state: 'DONE',
    eligible: false,
    message: MESSAGE,
    entries: memos.map((memo) => ({ memo, confirmed: true, status: 'CONFIRMED' })),
    ...more,
  })

const window = (page: Page) => page.getByTestId('first-creation')
const content = (page: Page) => window(page).locator('.modal-content')
const save = (page: Page) => window(page).getByTestId('first-creation-save')
const box = (page: Page) => window(page).locator('textarea')
const PREFILL = `${text('firstCreation.catalog.helpedSickPerson')} ${text('firstCreation.connector')} `

test('greets the member and asks what good they have done', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'overview', DUE)
  await expect(window(page).getByTestId('first-creation-welcome')).toHaveText(
    text('firstCreation.welcome', { name: 'Bibi' }),
  )
  await expect(window(page).getByTestId('first-creation-intro')).toHaveText(
    text('firstCreation.intro'),
  )
  await expect(save(page)).toBeDisabled()
  await sameElementPicture(content(page), info, 'first-creation-form')
})

test('stays away where the member is not eligible', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview')
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(window(page)).toBeHidden()
})

test('stays away from a member whose first creation is settled, and asks nothing', async ({
  page,
  graphql,
}) => {
  await enterWallet(
    page,
    graphql,
    'overview',
    { firstCreationStatus: status({ state: 'DONE', eligible: false }) },
    bibi({ firstCreationStatus: 'DONE' }),
  )
  await expect(page.locator('.main-page')).toBeVisible()
  await settled(page)
  await expect(window(page)).toBeHidden()
  expect(graphql.sentFor('firstCreationStatus')).toHaveLength(0)
})

test('opens the sentence in the box, asks for a few more words, and sends it whole', async ({
  page,
  graphql,
}) => {
  const sentence = `${PREFILL}ihr jeden Tag Essen gebracht habe`
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: done([sentence]),
  })
  // the old wallet's window takes the focus only after its fade, from the box opened before
  await expect
    .poll(() => window(page).evaluate((element) => element.contains(document.activeElement)))
    .toBe(true)
  await window(page).getByTestId('first-creation-stem-helpedSickPerson').click()
  await expect(box(page)).toHaveValue(PREFILL)
  await expect(box(page)).toBeFocused()
  // the opening alone is nothing written
  await expect(save(page)).toBeDisabled()
  await box(page).fill(`${PREFILL}ihr Essen`)
  await expect(window(page).locator('.fc-too-short')).toHaveText(text('firstCreation.tooShort'))
  await expect(save(page)).toBeDisabled()
  await box(page).fill(`${sentence} `)
  await expect(window(page).locator('.fc-too-short')).toHaveCount(0)
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
  expect(graphql.sentFor('submitFirstCreation')[0].variables).toEqual({
    entries: [{ catalogKey: 'helpedSickPerson', text: sentence }],
  })
})

test('sends a tick as an entry without words, and takes one of two ticks for the other', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: done([text('firstCreation.checks.child')]),
  })
  const retiree = window(page).getByTestId('first-creation-check-retiree')
  const child = window(page).getByTestId('first-creation-check-child')
  await retiree.click()
  await expect(retiree).toHaveAttribute('aria-pressed', 'true')
  await child.click()
  await expect(child).toHaveAttribute('aria-pressed', 'true')
  await expect(retiree).toHaveAttribute('aria-pressed', 'false')
  await expect(window(page).getByTestId('first-creation-count')).toHaveText('ein Eintrag')
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
  expect(graphql.sentFor('submitFirstCreation')[0].variables).toEqual({
    entries: [{ catalogKey: 'child', text: null }],
  })
})

test('goes back to the open box of a beginning rather than opening a second', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', DUE)
  const stem = window(page).getByTestId('first-creation-stem-helpedSickPerson')
  await stem.click()
  await stem.click()
  await expect(box(page)).toHaveCount(1)
  await box(page).fill(`${PREFILL}ihr vorgelesen habe`)
  await window(page).getByTestId('first-creation-again-helpedSickPerson').click()
  await expect(box(page)).toHaveCount(2)
  await expect(box(page).nth(1)).toBeFocused()
  // an empty box neither counts nor holds Save
  await expect(window(page).getByTestId('first-creation-count')).toHaveText('ein Eintrag')
  await expect(save(page)).toBeEnabled()
  await window(page).locator('[data-test^="first-creation-remove-"]').nth(1).click()
  await expect(box(page)).toHaveCount(1)
})

test('keeps what was written over a reload of the tab, until it is sent', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet keeps nothing over a reload')
  const sentence = `${PREFILL}ihr jeden Tag Essen gebracht habe`
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: done([sentence]),
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  await window(page).getByTestId('first-creation-stem-helpedSickPerson').click()
  await box(page).fill(sentence)
  // kept with the next draw, a frame after the key
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('gradido-first-creation-draft')))
    .toContain('ihr jeden Tag Essen gebracht habe')
  await page.reload()
  await expect(box(page)).toHaveValue(sentence)
  await expect(window(page).getByTestId('first-creation-check-retiree')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
  // sent, it is gone from the tab
  expect(
    await page.evaluate(() => sessionStorage.getItem('gradido-first-creation-draft')),
  ).toBeNull()
})

test('shows more beginnings of a category, and keeps a written one when it folds', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', DUE)
  const hidden = window(page).getByTestId('first-creation-stem-accompaniedHardTime')
  await expect(hidden).toHaveCount(0)
  const more = window(page).getByTestId('first-creation-more-cannotThemselves')
  await expect(more).toHaveText(text('firstCreation.showMore', { count: 1 }))
  await more.click()
  await hidden.click()
  await more.click()
  // nothing of the category is hidden any more: the beginning with its box stays
  await expect(hidden).toBeVisible()
  await expect(more).toHaveCount(0)
})

test('opens no more than ten entries', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', DUE)
  await window(page).getByTestId('first-creation-check-retiree').click()
  for (const stem of [
    'helpedSickPerson',
    'helpedOldPerson',
    'supportedDisabledPerson',
    'caredForChildren',
    'lookedAfterGrandchildren',
    'nursedRelative',
    'supportedClub',
    'fireBrigadeRescue',
    'helpedParish',
  ]) {
    await window(page).getByTestId(`first-creation-stem-${stem}`).click()
  }
  await expect(window(page).getByTestId('first-creation-max')).toHaveText(
    text('firstCreation.maxEntries', { max: 10 }),
  )
  await window(page).getByTestId('first-creation-stem-animalShelter').click()
  await expect(box(page)).toHaveCount(9)
})

test('thanks with one tick after another, then the message and the balance', async ({
  page,
  graphql,
}, info) => {
  await page.clock.install()
  const memos = [text('firstCreation.checks.retiree'), `${PREFILL}ihr vorgelesen habe`]
  await enterWallet(page, graphql, 'overview', { ...DUE, submitFirstCreation: done(memos) })
  await window(page).getByTestId('first-creation-check-retiree').click()
  await save(page).click()
  const result = window(page).getByTestId('first-creation-result')
  await expect(result).toBeVisible()
  await holdClock(page)
  await expect(result.getByTestId('first-creation-tick')).toHaveCount(0)
  await page.clock.runFor(2500)
  await expect(result.getByTestId('first-creation-tick')).toHaveCount(1)
  await page.clock.runFor(2500)
  await expect(result.getByTestId('first-creation-tick')).toHaveCount(2)
  await expect(window(page).getByTestId('first-creation-message')).toHaveCount(0)
  await page.clock.runFor(2500)
  await page.clock.resume()
  await expect(window(page).getByTestId('first-creation-message')).toHaveText(MESSAGE)
  await expect(window(page).getByTestId('first-creation-balance')).toContainText('100,00')
  await expect(window(page).getByTestId('first-creation-why-more-link')).toHaveAttribute(
    'target',
    '_blank',
  )
  await sameElementPicture(content(page), info, 'first-creation-result')
  await window(page).getByTestId('first-creation-to-account').click()
  await expect(window(page)).toBeHidden()
})

test('leads to thanking whoever brought the member here', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: done([], { referrerAlias: 'peter' }),
    // the old wallet's send form asks who that is
    user: { alias: 'peter', gradidoID: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' },
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  await save(page).click()
  await window(page).getByTestId('first-creation-thank').click()
  await expect(page).toHaveURL(/\/send\/Gradido%20Entwicklung\/peter$/)
  await settled(page)
  await expect(window(page)).toBeHidden()
})

test('says that a person will look first', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: status({
      state: 'IN_REVIEW',
      eligible: false,
      entries: [
        { memo: text('firstCreation.checks.retiree'), confirmed: false, status: 'PENDING' },
      ],
    }),
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-review-message')).toHaveText(
    text('firstCreation.review'),
  )
  await expect(window(page).getByTestId('first-creation-tick')).toHaveCount(0)
})

test('shows the sentences while the community reads them', async ({ page, graphql }, info) => {
  let answer: ((value: unknown) => void) | undefined
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: () => new Promise((resolve) => (answer = resolve)),
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  await save(page).click()
  const waiting = window(page).getByTestId('first-creation-waiting')
  await expect(waiting.getByTestId('first-creation-pending-0')).toHaveText(
    text('firstCreation.checks.retiree'),
  )
  // nothing to press while the answer is out
  await expect(window(page).locator('.modal-footer')).toHaveCount(0)
  await sameElementPicture(content(page), info, 'first-creation-waiting')
  answer?.(done([text('firstCreation.checks.retiree')]))
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
})

test('asks where it stands when the answer does not come, and says that nothing was filed', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: new Failure('Gateway Timeout'),
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  const asked = graphql.sentFor('firstCreationStatus').length
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-failed')).toHaveText(
    text('firstCreation.failed'),
  )
  expect(graphql.sentFor('firstCreationStatus').length).toBeGreaterThan(asked)
  // the tick stays
  await expect(window(page).getByTestId('first-creation-check-retiree')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('takes a creation the server filed though the answer was lost', async ({ page, graphql }) => {
  // however soon after the last answer: what was read before the creation is not what is so now
  await page.clock.setFixedTime(new Date())
  await enterWallet(page, graphql, 'overview', {
    ...DUE,
    submitFirstCreation: new Failure('Gateway Timeout'),
  })
  await window(page).getByTestId('first-creation-check-retiree').click()
  const balance = { ...WALLET.transactionList.balance, balance: '200' }
  graphql.answer({
    firstCreationStatus: done([text('firstCreation.checks.retiree')]),
    // the old wallet reads the balance off the booking list, the new one asks for it alone
    transactionList: { ...WALLET.transactionList, balance },
    balance,
  })
  await save(page).click()
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
  await expect(page.locator('.gdd-amount')).toContainText('200,00')
})

test('waits for a creation that runs on, asking every five seconds', async ({ page, graphql }) => {
  await page.clock.install()
  await enterWallet(page, graphql, 'overview', {
    firstCreationStatus: status({ state: 'SUBMITTED', eligible: true }),
  })
  await expect(window(page).getByTestId('first-creation-waiting')).toBeVisible()
  // the request is not this window's: the way out is there
  await expect(window(page).getByTestId('first-creation-waiting-close')).toBeVisible()
  graphql.answer({ firstCreationStatus: done([text('firstCreation.checks.retiree')]) })
  await page.clock.runFor(5000)
  await expect(window(page).getByTestId('first-creation-result')).toBeVisible()
})

test.describe('where nothing comes to mind', () => {
  test('asks once whether this is a project account, and skips on "later"', async ({
    page,
    graphql,
  }, info) => {
    await enterWallet(page, graphql, 'overview', { ...DUE, skipFirstCreation: true })
    await window(page).getByTestId('first-creation-nothing').click()
    await expect(window(page).getByTestId('first-creation-project-ask')).toContainText(
      text('firstCreation.projectAsk.title'),
    )
    await sameElementPicture(content(page), info, 'first-creation-project-ask')
    await window(page).getByTestId('first-creation-later').click()
    await expect(window(page)).toBeHidden()
    expect(graphql.sentFor('skipFirstCreation')).toHaveLength(1)
  })

  test('closes at once the second time', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', {
      firstCreationStatus: status({ skippedBefore: true }),
      skipFirstCreation: true,
    })
    await window(page).getByTestId('first-creation-nothing').click()
    await expect(window(page)).toBeHidden()
    expect(graphql.sentFor('skipFirstCreation')).toHaveLength(1)
  })

  test('declares a project account once the word is typed', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', { ...DUE, declareProjectAccount: true })
    await window(page).getByTestId('first-creation-nothing').click()
    await window(page).getByTestId('first-creation-project-account').click()
    await window(page).getByTestId('project-account-confirm-next').click()
    const declare = window(page).getByTestId('project-account-confirm-declare')
    await expect(declare).toBeDisabled()
    await window(page)
      .getByTestId('project-account-confirm-word')
      .fill(text('settings.creationAccount.confirm.word'))
    await declare.click()
    await expect(window(page)).toBeHidden()
    expect(graphql.sentFor('declareProjectAccount')).toHaveLength(1)
    await settled(page)
    expect(graphql.sentFor('skipFirstCreation')).toHaveLength(0)
  })

  test('says why the account cannot be a project account', async ({ page, graphql }) => {
    await enterWallet(page, graphql, 'overview', {
      ...DUE,
      declareProjectAccount: new Failure('PROJECT_ACCOUNT_REFUSED: OPEN_CONTRIBUTIONS'),
    })
    await window(page).getByTestId('first-creation-nothing').click()
    await window(page).getByTestId('first-creation-project-account').click()
    await window(page).getByTestId('project-account-confirm-next').click()
    await window(page)
      .getByTestId('project-account-confirm-word')
      .fill(text('settings.creationAccount.confirm.word'))
    await window(page).getByTestId('project-account-confirm-declare').click()
    await expect(window(page).getByTestId('first-creation-project-failed')).toHaveText(
      text('settings.creationAccount.openContributions'),
    )
  })
})
