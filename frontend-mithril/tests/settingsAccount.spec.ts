// AI-GENERATED — not an architecture reference
// Settings > account: the user name and its changes of the year, the e-mail address, the name,
// the password, and whether the account is a person's or a project's. And the password the
// settings ask for where the device only keeps the member signed in.
import type { Locator, Page, TestInfo } from '@playwright/test'
import { BIBI, tokenOf } from '../test/member'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { sameElementPicture } from './fixtures/picture'
import { bibi } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const NOW = new Date('2026-12-20T10:00:00Z')
const aliasStatus = (more = {}) => ({
  aliasStatus: {
    __typename: 'AliasStatus',
    changesLeft: 3,
    nextChangeAt: null,
    ownAliases: ['bibi', 'Biber'],
    aliasSettled: true,
    ...more,
  },
})
// the two wallets put a field's `data-test` at its input or around it
const newEmail = (page: Page) => page.locator('#user-email input[type="email"]:not([readonly])')
const emailPassword = (page: Page) => page.locator('#user-email input[type="password"]')
type Graphql = Parameters<typeof enterWallet>[1]
const ADDRESS = 'settings/account'
const PAGE = { ...aliasStatus(), checkUsername: true }
// the spec of a page: the name is the member's own
const enter = (page: Page, graphql: Graphql, answers: object = {}, more = {}) =>
  enterWallet(page, graphql, ADDRESS, { ...PAGE, ...answers }, bibi({ alias: 'bibi', ...more }))

// What stands above a part is of another height in the new wallet. So the user name is taken out,
// and the part set on a whole pixel: the fraction of one shifts the letters.
async function partPicture(part: Locator, info: TestInfo, name: string, mask?: Locator[]) {
  await part
    .page()
    .locator('.col-md-6:has(#username-form)')
    .evaluate((column: HTMLElement) => column.style.setProperty('display', 'none'))
  await part.evaluate((element: HTMLElement) => {
    const top = element.getBoundingClientRect().top + scrollY
    element.style.setProperty('position', 'relative')
    element.style.setProperty('top', `${Math.ceil(top) - top}px`)
  })
  await sameElementPicture(part, info, name, mask)
}

test.beforeEach(({ page }) => page.clock.install({ time: NOW }))

test('shows the account', async ({ page, graphql }, info) => {
  await enter(page, graphql)
  await expect(page.getByTestId('username-quota-left')).toContainText('3')
  await expect(page.getByTestId('email-current')).toHaveValue('bibi@bloxberg.de')
  // part by part: the names between them keep the place of what they say (below)
  await partPicture(page.locator('#user-email'), info, 'account-email')
  await partPicture(page.getByTestId('creation-account'), info, 'account-creation')
})

test('keeps its layout whatever the fields say', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet moves with every sentence')
  await enter(page, graphql, {
    checkUsername: ({ username }: { username: string }) => username !== 'peter',
  })
  await expect(page.getByTestId('username-quota-left')).toBeVisible()
  await settled(page)
  // the parts of the page, and what stands under the fields
  const places = () =>
    page
      .locator('#user-email, [data-test^="username-quota"], [data-test="lastname"], #change_pwd')
      .evaluateAll((parts) =>
        parts.map((part) => Math.round(part.getBoundingClientRect().top + scrollY)),
      )
  const before = await places()
  const alias = page.locator('#username-form input')
  for (const [typed, said] of [
    ['bi bi', text('form.validation.username-allowed-chars')],
    ['peter', text('form.validation.username-unique')],
    ['bibiana', text('settings.username.first-free')],
  ]) {
    await alias.fill(typed)
    await alias.blur()
    await expect(page.locator('#username-form')).toContainText(said)
    expect(await places()).toEqual(before)
  }
  await page.getByTestId('email-change-open').click()
  await expect(page.locator('#email-new')).toBeVisible()
  const opened = await places()
  for (const typed of ['bibi@', 'bibi@bloxberg.de']) {
    await page.locator('#email-new').fill(typed)
    await page.locator('#email-password').focus()
    await page.locator('#email-password').blur()
    expect(await places()).toEqual(opened)
  }
  await page.getByRole('button', { name: text('form.cancel') }).click()
  const first = page.getByTestId('firstname').locator('input')
  for (const typed of ['B', 'Bibiana']) {
    await first.fill(typed)
    await first.blur()
    await expect(page.getByTestId('submit-userdata')).toBeVisible()
    expect(await places()).toEqual(before)
  }
})

test.describe('the user name', () => {
  const username = (page: Page) => page.locator('#username-form input')
  const save = (page: Page) => page.getByTestId('submit-username-button')
  const window_ = (page: Page) => page.locator('.modal.show')

  test('changes only after both names were shown, and says how often it still may', async ({
    page,
    graphql,
  }, info) => {
    await enter(page, graphql, { updateUserInfos: true })
    await expect(save(page)).toBeHidden()
    await username(page).fill('bibiana')
    await save(page).click()
    await expect(page.getByTestId('confirm-old')).toHaveText('bibi')
    await expect(page.getByTestId('confirm-new')).toHaveText('bibiana')
    await expect(page.getByTestId('confirm-left')).toContainText('2')
    await sameElementPicture(window_(page).locator('.modal-content'), info, 'account-username')
    await page.getByTestId('confirm-cancel').click()
    await expect(window_(page)).toHaveCount(0)
    expect(graphql.sentFor('updateUserInfos')).toEqual([])
    graphql.answer(aliasStatus({ changesLeft: 2, ownAliases: ['bibi', 'Biber', 'bibiana'] }))
    await save(page).click()
    await page.getByTestId('confirm-change').click()
    await expect(page.getByText(text('settings.username.change-success'))).toBeVisible()
    expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
      { alias: 'bibiana' },
    ])
    await expect(page.getByTestId('username-quota-left')).toContainText('2')
    // it is the member's now
    await expect(page.locator('#username-form')).not.toContainText(
      text('settings.username.first-free'),
    )
    await expect(save(page)).toBeHidden()
  })

  test('opens the button only once the server said the name is free', async ({
    page,
    graphql,
  }, info) => {
    test.skip(info.project.name.startsWith('old'), 'the old wallet checks the name its own way')
    let answer: ((free: boolean) => void) | undefined
    await enter(page, graphql, {
      checkUsername: () => new Promise<boolean>((resolve) => (answer = resolve)),
    })
    // each time the button is locked or opened: a click while it is open for a moment is lost
    await save(page).evaluate((button) => {
      const locked = [button.hasAttribute('disabled')]
      Object.assign(window, { locked })
      new MutationObserver(() => locked.push(button.hasAttribute('disabled'))).observe(button, {
        attributeFilter: ['disabled'],
      })
    })
    await username(page).fill('bibiana')
    await expect.poll(() => answer !== undefined).toBe(true)
    await expect(save(page)).toBeDisabled()
    answer?.(true)
    await expect(save(page)).toBeEnabled()
    expect(await page.evaluate(() => Reflect.get(window, 'locked'))).toEqual([true, false])
    expect(graphql.sentFor('checkUsername')).toHaveLength(1)
  })

  test('says which change is the last one, and that an own name costs none', async ({
    page,
    graphql,
  }) => {
    await enter(page, graphql, { ...aliasStatus({ changesLeft: 1 }) })
    await username(page).fill('bibiana')
    await save(page).click()
    await expect(page.getByTestId('confirm-last')).toBeVisible()
    await page.getByTestId('confirm-cancel').click()
    await expect(window_(page)).toHaveCount(0)
    await username(page).fill('BIBER')
    await save(page).click()
    await expect(page.getByTestId('confirm-free')).toBeVisible()
  })

  test('names the day of the next change once none is left, and still takes an own name', async ({
    page,
    graphql,
  }) => {
    await enter(page, graphql, {
      ...aliasStatus({ changesLeft: 0, nextChangeAt: '2027-03-05T10:00:00.000Z' }),
    })
    await expect(page.getByTestId('username-quota-blocked')).toHaveText(
      text('settings.username.quota-blocked', { date: '5.3.2027' }),
    )
    await username(page).fill('bibiana')
    await expect(save(page)).toBeDisabled()
    await username(page).fill('biber')
    await expect(save(page)).toBeEnabled()
  })

  test('is not saved where it is taken or breaks a rule', async ({ page, graphql }) => {
    await enter(page, graphql, { checkUsername: false })
    await username(page).fill('peter')
    await username(page).blur()
    await expect(page.locator('#username-form')).toContainText(
      text('form.validation.username-unique'),
    )
    await expect(save(page)).toBeDisabled()
    const asked = graphql.sentFor('checkUsername').length
    await username(page).fill('pe ter')
    await expect(page.locator('#username-form')).toContainText(
      text('form.validation.username-allowed-chars'),
    )
    await expect(save(page)).toBeDisabled()
    expect(graphql.sentFor('checkUsername').length).toBe(asked)
  })

  test('says when the last change was spent meanwhile', async ({ page, graphql }) => {
    // however soon after the last answer: what was read before the change is not what is so now
    await page.clock.setFixedTime(NOW)
    await enter(page, graphql, {
      updateUserInfos: new Failure('ALIAS_QUOTA_EXHAUSTED'),
    })
    await username(page).fill('bibiana')
    await save(page).click()
    graphql.answer(aliasStatus({ changesLeft: 0, nextChangeAt: '2027-03-05T10:00:00.000Z' }))
    await page.getByTestId('confirm-change').click()
    await expect(
      page.getByText(text('settings.username.quota-blocked', { date: '5.3.2027' })).first(),
    ).toBeVisible()
    await expect(page.getByTestId('username-quota-blocked')).toBeVisible()
  })
})

test.describe('the e-mail address', () => {
  const pending = (resendAllowedAt: string) => ({
    __typename: 'PendingEmailChange',
    email: 'bibi@garten.de',
    requestedAt: NOW.toISOString(),
    resendAllowedAt,
  })

  test('changes with the password', async ({ page, graphql }) => {
    await page.clock.setFixedTime(NOW)
    await enter(page, graphql)
    await page.getByTestId('email-change-open').click()
    await expect(page.getByTestId('email-submit')).toBeDisabled()
    await newEmail(page).fill('bibi@garten.de')
    await emailPassword(page).fill('falsch')
    // no picture: the new wallet keeps a line under each field (`keeps its layout …`)
    graphql.answer({ requestEmailChange: new Failure('Password is invalid') })
    await page.getByTestId('email-submit').click()
    await expect(page.getByText(text('settings.email.error-password'))).toBeVisible()
    const change = pending('2026-12-20T10:10:00.000Z')
    graphql.answer({ requestEmailChange: change, pendingEmailChange: change })
    await emailPassword(page).fill('Aa12345_')
    await page.getByTestId('email-submit').click()
    await expect(
      page.getByText(text('settings.email.sent', { email: 'bibi@garten.de' })),
    ).toBeVisible()
    await expect(page.getByTestId('email-pending')).toContainText('bibi@garten.de')
    expect(graphql.sentFor('requestEmailChange').at(-1)?.variables).toEqual({
      email: 'bibi@garten.de',
      password: 'Aa12345_',
    })
  })

  test('is mailed again after the wait, and the change taken back', async ({
    page,
    graphql,
  }, info) => {
    const change = pending('2026-12-20T10:05:00.000Z')
    await enter(page, graphql, {
      pendingEmailChange: change,
      resendEmailChange: change,
      cancelEmailChange: true,
    })
    await expect(page.getByTestId('email-resend')).toBeDisabled()
    await expect(page.getByTestId('email-resend')).toContainText('5')
    await partPicture(page.locator('#user-email'), info, 'account-email-pending', [
      // another red
      page.getByTestId('email-pending').locator('p'),
    ])
    await page.clock.runFor('05:30')
    await page.getByTestId('email-resend').click()
    await expect(
      page.getByText(text('settings.email.sent', { email: 'bibi@garten.de' })),
    ).toBeVisible()
    await settled(page)
    graphql.answer({ pendingEmailChange: null })
    await page.getByTestId('email-cancel').click()
    await expect(page.getByText(text('settings.email.cancelled'))).toBeVisible()
    await expect(page.getByTestId('email-change-open')).toBeVisible()
  })
})

test('saves the name once it differs, with Enter as well', async ({ page, graphql }) => {
  await enter(page, graphql, { updateUserInfos: true })
  await expect(page.getByTestId('submit-userdata')).toBeHidden()
  const first = page.locator('[data-test="firstname"]').locator('xpath=descendant-or-self::input')
  await first.fill('Bibiana')
  await expect(page.getByTestId('submit-userdata')).toBeVisible()
  await first.press('Enter')
  await expect(page.getByText(text('settings.name.change-success'))).toBeVisible()
  expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
    { firstName: 'Bibiana', lastName: 'Bloxberg' },
  ])
  await expect(page.getByTestId('submit-userdata')).toBeHidden()
})

test.describe('the password', () => {
  const fill = async (page: Page) => {
    await page.getByTestId('open-password-change-form').click()
    const fields = page.locator('#change_pwd input')
    await fields.nth(0).fill('Aa12345_')
    await fields.nth(1).fill('Neues_Wort1')
    await fields.nth(2).fill('Neues_Wort1')
  }
  const kept = (page: Page) => page.evaluate(() => localStorage.getItem('gradido-lite-token'))

  test('is changed with the old one', async ({ page, graphql }, info) => {
    await enter(page, graphql, { updateUserInfos: true })
    await page.getByTestId('open-password-change-form').click()
    await sameElementPicture(page.locator('#change_pwd'), info, 'account-password', [
      // locked until the fields fit
      page.getByTestId('submit-new-password-btn'),
    ])
    await page.getByTestId('open-password-change-form').click()
    await expect(page.locator('#change_pwd input')).toHaveCount(0)
    await fill(page)
    await page.getByTestId('submit-new-password-btn').click()
    await expect(page.getByText(text('message.reset'))).toBeVisible()
    await expect(page.locator('#change_pwd input')).toHaveCount(0)
    expect(graphql.sentFor('updateUserInfos').map(({ variables }) => variables)).toEqual([
      { password: 'Aa12345_', passwordNew: 'Neues_Wort1' },
    ])
    expect(graphql.sentFor('startLiteSession')).toEqual([])
  })

  // it ends every long-lived sign-in of the member, this device's as well
  test('keeps a member signed in who wanted to stay so', async ({ page, graphql }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('gradido-lite-token', value),
      JSON.stringify({ token: 'lite_before', member: BIBI }),
    )
    await enter(
      page,
      graphql,
      { updateUserInfos: true, startLiteSession: 'lite_after' },
      { liteToken: 'lite_before' },
    )
    await fill(page)
    await page.getByTestId('submit-new-password-btn').click()
    await expect.poll(() => kept(page)).toContain('lite_after')
  })

  test('says why it was not changed', async ({ page, graphql }) => {
    await enter(page, graphql, {
      updateUserInfos: new Failure('Old password is invalid'),
    })
    await fill(page)
    await page.getByTestId('submit-new-password-btn').click()
    await expect(page.getByText('Old password is invalid').first()).toBeVisible()
    await expect(page.locator('#change_pwd input').first()).toHaveValue('Aa12345_')
  })
})

test.describe('a person or a project', () => {
  const choice = (page: Page, name: 'person' | 'project') =>
    page.getByTestId('creation-account').locator(`input[value="${name}"]`)
  // the old wallet's radio stays at the wish, whatever the answer
  const choiceIs = async (page: Page, project: string, name: 'person' | 'project') => {
    if (!project.startsWith('old')) {
      await expect(choice(page, name)).toBeChecked()
    }
  }
  // so it is put back there first: a click on it would be none
  const wish = async (page: Page, name: 'person' | 'project') => {
    await choice(page, name === 'person' ? 'project' : 'person').click()
    await choice(page, name).click()
  }
  const askSupport = (page: Page) =>
    page.getByRole('button', { name: text('settings.creationAccount.confirm.send') })
  const declare = async (page: Page) => {
    await wish(page, 'project')
    await page.getByTestId('project-account-confirm-next').click()
    await page
      .getByTestId('project-account-confirm-word')
      .fill(text('settings.creationAccount.confirm.word').toLowerCase())
    await page.getByTestId('project-account-confirm-declare').click()
  }

  test('becomes a project only with the word typed', async ({ page, graphql }, info) => {
    await enter(page, graphql, { declareProjectAccount: true })
    await expect(choice(page, 'person')).toBeChecked()
    await choice(page, 'project').click()
    await choiceIs(page, info.project.name, 'person')
    await sameElementPicture(
      page.locator('.modal.show .modal-content'),
      info,
      'account-project-question',
    )
    await page.getByTestId('project-account-confirm-cancel').click()
    await expect(page.getByTestId('project-account-confirm')).toHaveCount(0)
    expect(graphql.sentFor('declareProjectAccount')).toEqual([])
    await declare(page)
    await expect(page.getByText(text('settings.creationAccount.declared'))).toBeVisible()
    await expect(choice(page, 'project')).toBeChecked()
  })

  test('stays a person while contributions are open', async ({ page, graphql }, info) => {
    await enter(page, graphql, {
      declareProjectAccount: new Failure('OPEN_CONTRIBUTIONS'),
    })
    await declare(page)
    await expect(
      page.getByText(text('settings.creationAccount.openContributions')).first(),
    ).toBeVisible()
    await choiceIs(page, info.project.name, 'person')
  })

  test('asks the support for the way back', async ({ page, graphql }, info) => {
    await enter(page, graphql, { requestCreationRight: true }, { creationAllowed: false })
    await choice(page, 'person').click()
    await askSupport(page).click()
    await expect(page.getByTestId('creation-account-hint')).toHaveText(
      text('settings.creationAccount.requested'),
    )
    await choiceIs(page, info.project.name, 'project')
    await sameElementPicture(page.getByTestId('creation-account-hint'), info, 'account-project')
    for (const [refusal, sentence] of [
      ['RATE_LIMITED', 'settings.creationAccount.rateLimited'],
      ['MAIL_FAILED', 'settings.creationAccount.mailFailed'],
    ]) {
      graphql.answer({ requestCreationRight: new Failure(refusal) })
      await wish(page, 'person')
      await askSupport(page).click()
      await expect(page.getByText(text(sentence)).first()).toBeVisible()
      await settled(page)
    }
  })
})

// "Angemeldet bleiben": the hour has run out, the device's long-lived sign-in goes on. It does
// not reach what changes how the account is signed into.
test.describe('the password before the settings', () => {
  // of a new hour: the old wallet takes none it has had before
  const NEXT_TOKEN = tokenOf(BIBI, { iat: 2, exp: 602 })
  const LITE = JSON.stringify({ token: 'lite_bibi', member: BIBI })
  const asks = (page: Page) => page.locator('#modalPasswordConfirmation')
  const enterKept = async (page: Page, graphql: Graphql) => {
    await enterWallet(page, graphql, 'overview', PAGE, bibi({ liteToken: 'lite_bibi' }))
    // the old wallet takes it only where the box was ticked
    await page.evaluate((lite) => localStorage.setItem('gradido-lite-token', lite), LITE)
    // the hour of the token (ten minutes in the specs) passes
    await page.clock.fastForward('11:00')
    await settled(page)
  }
  const confirm = async (page: Page, password: string) => {
    await asks(page).locator('input[type="password"]').fill(password)
    await asks(page).locator('button[type="submit"]').click()
  }

  test('is asked for, and leads on to the page', async ({ page, graphql }, info) => {
    await enterKept(page, graphql)
    await page.goto(ADDRESS)
    await expect(asks(page)).toBeVisible()
    // the old wallet calls the field wrong before anything was typed
    await asks(page).locator('input').fill('falsch')
    await sameElementPicture(asks(page).locator('.modal-content'), info, 'password-confirmation', [
      asks(page).locator('input'),
    ])
    graphql.answer({ login: new Failure('No user with this credentials') })
    await confirm(page, 'falsch')
    await expect(asks(page)).toContainText(text('lite.wrong-password'))
    graphql.answer({ login: bibi() })
    graphql.renewToken(NEXT_TOKEN)
    await confirm(page, 'Aa12345_')
    await expect(page).toHaveURL(/\/settings\/account$/)
    await expect(asks(page)).toBeHidden()
    await expect(page.getByTestId('email-current')).toHaveValue('bibi@bloxberg.de')
    expect(graphql.sentFor('login').at(-1)?.variables).toMatchObject({
      email: 'bibi@bloxberg.de',
      password: 'Aa12345_',
    })
  })

  test('refused, leaves the member at the overview', async ({ page, graphql }) => {
    await enterKept(page, graphql)
    await page.goto(ADDRESS)
    await asks(page).getByText(text('form.cancel')).click()
    await expect(page).toHaveURL(/\/overview$/)
    await expect(asks(page)).toBeHidden()
  })

  // the hour may run out while the page is open
  test('is asked for by the server, and the question goes again', async ({ page, graphql }) => {
    await enter(page, graphql)
    let refused = false
    const change = {
      __typename: 'PendingEmailChange',
      email: 'bibi@garten.de',
      requestedAt: NOW.toISOString(),
      resendAllowedAt: NOW.toISOString(),
    }
    graphql.answer({
      requestEmailChange: () => {
        if (refused) {
          return change
        }
        refused = true
        return new Failure('403.14 - Password confirmation required')
      },
    })
    await page.getByTestId('email-change-open').click()
    await newEmail(page).fill('bibi@garten.de')
    await emailPassword(page).fill('Aa12345_')
    await page.getByTestId('email-submit').click()
    await expect(asks(page)).toBeVisible()
    graphql.renewToken(NEXT_TOKEN)
    await confirm(page, 'Aa12345_')
    await expect(
      page.getByText(text('settings.email.sent', { email: 'bibi@garten.de' })),
    ).toBeVisible()
    expect(graphql.sentFor('requestEmailChange')).toHaveLength(2)
  })
})
