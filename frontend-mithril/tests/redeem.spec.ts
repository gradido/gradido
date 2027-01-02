// AI-GENERATED — not an architecture reference
// The page a link opens as, `/redeem/<code>`: a member's link arrives as a thank-you on a sheet,
// whatever state it is in; a contribution link asks a guest in and is booked for a member.
import type { Page } from '@playwright/test'
import { expect, Failure, test } from './fixtures/graphql'
import { FACE, samePicture } from './fixtures/picture'
import { BIBI_TOKEN, bibi, landAt } from './fixtures/session'
import { text } from './fixtures/texts'
import { enterWallet } from './fixtures/wallet'

const CODE = 'a1b2c3d4e5f6a1b2c3d4e5f6'
const DAY = 24 * 60 * 60 * 1000

/** A member's open link of this community, made by mona ten days ago and open for four more. */
function memberLink(more: Record<string, unknown> = {}) {
  return {
    __typename: 'TransactionLink',
    id: 12,
    amount: '20',
    memo: 'Danke für die schönen Blumen im Garten!',
    createdAt: new Date(Date.now() - 10 * DAY).toISOString(),
    validUntil: new Date(Date.now() + 4 * DAY).toISOString(),
    redeemedAt: null,
    deletedAt: null,
    senderUser: { gradidoID: '3c4d5e6f-7081-4a92-8b3c-4d5e6f708192', alias: 'mona' },
    greeting: null,
    senderAvatar: null,
    communities: [],
    ...more,
  }
}

const GREETING = {
  motif: 'bouquet',
  line: 'Von Herzen danke!',
  recipientName: 'Bibi',
  hasPicture: false,
}

const CONTRIBUTION_LINK = {
  __typename: 'ContributionLink',
  id: 3,
  validTo: null,
  validFrom: null,
  amount: '50',
  name: 'Startguthaben',
  memo: 'Willkommen in der Gemeinschaft',
  cycle: 'ONCE',
  createdAt: new Date(Date.now() - 100 * DAY).toISOString(),
  code: 'CL-1a2b3c4d5e6f1a2b3c4d5e6f',
  link: 'http://localhost/redeem/CL-1a2b3c4d5e6f1a2b3c4d5e6f',
  deletedAt: null,
  maxAmountPerMonth: null,
}

const sheet = (page: Page) => page.getByTestId('redeem-thanks-paper')
const title = (page: Page) => page.getByTestId('redeem-thanks-title')
const toast = (page: Page) => page.locator('.gdd-toaster-body')

test('shows a guest the thank-you on its sheet, and asks them to take it', async ({
  page,
  graphql,
}, info) => {
  graphql.answer({ queryTransactionLink: memberLink() })
  await page.goto(`redeem/${CODE}`)

  await expect(title(page)).toHaveText(text('redeem-thanks.title'))
  await expect(sheet(page).getByTestId('redeem-thanks-paper-message')).toHaveText(
    'Danke für die schönen Blumen im Garten!',
  )
  await expect(sheet(page).getByTestId('redeem-thanks-paper-from')).toHaveText(
    'mona dankt Dir mit 20 Gradido',
  )
  await expect(page.getByTestId('redeem-thanks-have-account')).toHaveText(
    text('redeem-thanks.have-account'),
  )
  await expect(page.getByTestId('redeem-thanks-invite')).toHaveText(text('redeem-thanks.invite'))
  expect(graphql.sentFor('queryTransactionLink')[0].variables).toMatchObject({ code: CODE })
  await samePicture(page, info, 'redeem-guest')
})

test('shows the greeting a link carries: its motif, whom it is for, its line', async ({
  page,
  graphql,
}, info) => {
  graphql.answer({
    queryTransactionLink: memberLink({
      greeting: GREETING,
      memo: 'Von Herzen danke!\nFür die schönen Blumen.',
    }),
  })
  await page.goto(`redeem/${CODE}`)

  await expect(title(page)).toHaveText(text('thank-you-greeting.received-title'))
  await expect(sheet(page).getByTestId('redeem-thanks-paper-for')).toHaveText('FÜR BIBI')
  await expect(sheet(page).getByTestId('redeem-thanks-paper-line')).toHaveText('Von Herzen danke!')
  await expect(sheet(page).getByTestId('redeem-thanks-paper-message')).toHaveText(
    'Für die schönen Blumen.',
  )
  await expect(sheet(page).getByTestId('redeem-thanks-paper-motif')).toHaveAttribute(
    'src',
    /bouquet/,
  )
  await expect(sheet(page).getByTestId('redeem-thanks-paper-motif')).toHaveJSProperty(
    'complete',
    true,
  )
  await samePicture(page, info, 'redeem-greeting')
})

test('shows the photo of a greeting that carries one', async ({ page, graphql }) => {
  graphql.answer({
    queryTransactionLink: memberLink({ greeting: { ...GREETING, hasPicture: true } }),
  })
  let asked = 0
  await page.route(`**/api/thank-you-greeting-picture/${CODE}`, (route) => {
    asked++
    return route.fulfill({ body: Buffer.from(FACE, 'base64'), contentType: 'image/jpeg' })
  })
  await page.goto(`redeem/${CODE}`)

  const photo = sheet(page).getByTestId('redeem-thanks-paper-photo')
  await expect(photo).toHaveAttribute('alt', text('thank-you-greeting.photo-of', { name: 'mona' }))
  await expect(photo).toHaveJSProperty('complete', true)
  expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(sheet(page).getByTestId('redeem-thanks-paper-motif')).toHaveCount(0)
  expect(asked).toBe(1)
})

test('opens the form for an account on its own step: back shows the sheet, a reload too', async ({
  page,
  graphql,
}, info) => {
  graphql.answer({ queryTransactionLink: memberLink() })
  await page.goto(`redeem/${CODE}`)
  await page.getByTestId('redeem-thanks-accept').click()

  await expect(title(page)).toHaveText(text('redeem-thanks.account-title'))
  await expect(page.getByTestId('redeem-thanks-strip')).toHaveText(
    text('redeem-thanks.account-strip', { name: 'mona' }),
  )
  await expect(page.getByTestId('redeem-thanks-open-account')).toBeDisabled()
  await expect(page).toHaveURL(new RegExp(`/redeem/${CODE}$`))
  await samePicture(page, info, 'redeem-account')

  await page.goBack()
  await expect(sheet(page)).toBeVisible()
  await page.goForward()
  await expect(title(page)).toHaveText(text('redeem-thanks.account-title'))
  await page.reload()
  await expect(sheet(page)).toBeVisible()
})

async function fillAccount(page: Page) {
  await page.getByTestId('redeem-thanks-accept').click()
  await page.locator('#registerFirstname').fill('Bibi')
  await page.locator('#registerLastname').fill('Bloxberg')
  await page.locator('#email-input-field').fill('bibi@bloxberg.de')
  await page.locator('#newPassword-input-field').fill('Aa12345_')
  await page.locator('#newPasswordRepeat-input-field').fill('Aa12345_')
  await page.locator('#registerCheckbox').check()
}

test('opens the account, signs in and books the thank-you, then shows the overview', async ({
  page,
  graphql,
}) => {
  graphql.answer({
    queryTransactionLink: memberLink(),
    createUser: true,
    login: bibi(),
    redeemTransactionLink: true,
  })
  graphql.renewToken(BIBI_TOKEN)
  await page.goto(`redeem/${CODE}`)
  await fillAccount(page)

  await landAt(page, graphql, /\/overview$/, () =>
    page.getByTestId('redeem-thanks-open-account').click(),
  )
  expect(graphql.sentFor('createUser')[0].variables).toMatchObject({
    firstName: 'Bibi',
    lastName: 'Bloxberg',
    email: 'bibi@bloxberg.de',
    password: 'Aa12345_',
    redeemCode: CODE,
  })
  expect(graphql.sentFor('login')[0].variables).toMatchObject({
    email: 'bibi@bloxberg.de',
    password: 'Aa12345_',
  })
  expect(graphql.sentFor('redeemTransactionLink')[0].variables).toEqual({ code: CODE })
})

test('says "almost" where the new account cannot be signed in to', async ({
  page,
  graphql,
}, info) => {
  graphql.answer({
    queryTransactionLink: memberLink(),
    createUser: true,
    login: new Failure('No user with this credentials'),
  })
  await page.goto(`redeem/${CODE}`)
  await fillAccount(page)
  await page.getByTestId('redeem-thanks-open-account').click()

  await expect(page.getByTestId('redeem-thanks-almost')).toBeVisible()
  await expect(title(page)).toHaveText(text('redeem-thanks.almost-title'))
  await expect(page.getByTestId('redeem-thanks-almost-sign-in')).toHaveAttribute(
    'href',
    new RegExp(`/login/${CODE}$`),
  )
  expect(graphql.sentFor('redeemTransactionLink')).toHaveLength(0)
  await samePicture(page, info, 'redeem-almost')
})

test('lets a member take the thank-you with one tap', async ({ page, graphql }, info) => {
  await enterWallet(page, graphql, 'overview', {
    queryTransactionLink: memberLink(),
    redeemTransactionLink: true,
  })
  await page.goto(`redeem/${CODE}`)
  await expect(title(page)).toHaveText(text('redeem-thanks.title'))
  await expect(page.getByTestId('redeem-thanks-have-account')).toHaveCount(0)
  await samePicture(page, info, 'redeem-member')

  await page.getByTestId('redeem-thanks-accept').click()
  await expect(page).toHaveURL(/\/overview$/)
  expect(graphql.sentFor('redeemTransactionLink')).toEqual([
    { field: 'redeemTransactionLink', variables: { code: CODE } },
  ])
})

test('books a link of another community from there', async ({ page, graphql }) => {
  const foreign = {
    ...memberLink(),
    __typename: 'ForeignTransactionLink',
    code: CODE,
    senderCommunity: {
      foreign: true,
      name: 'Gradido Nachbarn',
      url: 'http://nachbarn.example',
      uuid: 'a9b8c7d6-e5f4-4321-8765-4321fedcba98',
    },
    picture: null,
  }
  await enterWallet(page, graphql, 'overview', {
    queryTransactionLink: foreign,
    disburseTransactionLink: true,
  })
  await page.goto(`redeem/${CODE}?codeCommunityUuid=a9b8c7d6-e5f4-4321-8765-4321fedcba98`)
  await page.getByTestId('redeem-thanks-accept').click()

  await expect(page).toHaveURL(/\/overview$/)
  expect(graphql.sentFor('queryTransactionLink')[0].variables).toMatchObject({
    code: CODE,
    codeCommunityUuid: 'a9b8c7d6-e5f4-4321-8765-4321fedcba98',
  })
  expect(graphql.sentFor('disburseTransactionLink')[0].variables).toEqual({
    senderCommunityUuid: 'a9b8c7d6-e5f4-4321-8765-4321fedcba98',
    code: CODE,
  })
  expect(graphql.sentFor('redeemTransactionLink')).toHaveLength(0)
})

test('goes to the overview and says why, where the booking is refused', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', {
    queryTransactionLink: memberLink(),
    redeemTransactionLink: new Failure('Transaction link already redeemed'),
  })
  await page.goto(`redeem/${CODE}`)
  await page.getByTestId('redeem-thanks-accept').click()

  await expect(toast(page)).toContainText('Transaction link already redeemed')
  await expect(page).toHaveURL(/\/overview$/)
})

test('shows the sender their own link as the other person will see it', async ({
  page,
  graphql,
}) => {
  await enterWallet(page, graphql, 'overview', {
    queryTransactionLink: memberLink({
      senderUser: { gradidoID: bibi().gradidoID, alias: 'bibi' },
    }),
  })
  await page.goto(`redeem/${CODE}`)

  await expect(title(page)).toHaveText(text('redeem-thanks.own-title'))
  await expect(page.getByTestId('redeem-thanks-own-text')).toHaveText(
    text('redeem-thanks.own-text'),
  )
  await expect(page.getByTestId('redeem-thanks-own-links')).toHaveAttribute(
    'href',
    /\/transactions$/,
  )
  await expect(page.getByTestId('redeem-thanks-accept')).toHaveCount(0)
})

test('says what became of a link opened later', async ({ page, graphql }, info) => {
  graphql.answer({
    queryTransactionLink: memberLink({ validUntil: new Date(Date.now() - DAY).toISOString() }),
  })
  await page.goto(`redeem/${CODE}`)
  await expect(page.getByTestId('redeem-thanks-expired')).toBeVisible()
  // created eleven days before it ran out
  await expect(title(page)).toHaveText(text('redeem-thanks.expired-title', { days: 9 }))
  await expect(page.getByTestId('redeem-thanks-text')).toHaveText(
    text('redeem-thanks.expired-text', { name: 'mona' }),
  )
  await expect(sheet(page)).toHaveCount(0)
  await samePicture(page, info, 'redeem-expired')

  // accepted comes before run out
  graphql.answer({
    queryTransactionLink: memberLink({
      validUntil: new Date(Date.now() - DAY).toISOString(),
      redeemedAt: '2026-12-01T10:00:00.000Z',
    }),
  })
  await page.reload()
  await expect(page.getByTestId('redeem-thanks-accepted')).toBeVisible()
  await expect(title(page)).toHaveText(text('redeem-thanks.accepted-title'))
  await expect(page.getByTestId('redeem-thanks-text')).toContainText('1. Dezember 2026')
  await expect(page.getByTestId('redeem-thanks-to-account')).toHaveText(
    text('redeem-thanks.to-account'),
  )

  graphql.answer({ queryTransactionLink: memberLink({ deletedAt: '2026-12-02T10:00:00.000Z' }) })
  await page.reload()
  await expect(page.getByTestId('redeem-thanks-deleted')).toBeVisible()
  await expect(title(page)).toHaveText(text('redeem-thanks.deleted-title'))
  await expect(page.getByTestId('redeem-thanks-text')).toContainText('mona')
  await expect(page.getByTestId('redeem-thanks-text')).toContainText('2. Dezember 2026')
})

test('asks a guest in on a contribution link, with its code', async ({ page, graphql }, info) => {
  graphql.answer({ queryTransactionLink: CONTRIBUTION_LINK })
  await page.goto('redeem/CL-1a2b3c4d5e6f1a2b3c4d5e6f')

  await expect(page.locator('.redeem-logged-out')).toContainText('Willkommen in der Gemeinschaft')
  await samePicture(page, info, 'redeem-contribution-link')

  const loggedOut = page.locator('.redeem-logged-out')
  await loggedOut.getByText(text('gdd_per_link.to-register')).click()
  await expect(page).toHaveURL(/\/register\/CL-1a2b3c4d5e6f1a2b3c4d5e6f$/)
  await page.goBack()
  await loggedOut.getByText(text('gdd_per_link.to-login')).click()
  await expect(page).toHaveURL(/\/login\/CL-1a2b3c4d5e6f1a2b3c4d5e6f$/)
})

test('books a contribution link for a member as the page opens', async ({ page, graphql }) => {
  await enterWallet(page, graphql, 'overview', {
    queryTransactionLink: CONTRIBUTION_LINK,
    redeemTransactionLink: true,
  })
  await page.goto('redeem/CL-1a2b3c4d5e6f1a2b3c4d5e6f')

  await expect(toast(page)).toHaveText(text('gdd_per_link.redeemed', { n: '50' }))
  await expect(page).toHaveURL(/\/overview$/)
  expect(graphql.sentFor('redeemTransactionLink')[0].variables).toEqual({
    code: 'CL-1a2b3c4d5e6f1a2b3c4d5e6f',
  })
})

test('says so where the link cannot be asked for', async ({ page, graphql }) => {
  graphql.answer({ queryTransactionLink: new Failure('database on fire') })
  await page.goto(`redeem/${CODE}`)

  await expect(toast(page)).toHaveText(text('gdd_per_link.redeemlink-error'))
})

test('asks again for the link, and opens as it would have: with its photo', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet leaves the page empty')
  await page.clock.install()
  let failed = false
  graphql.answer({
    queryTransactionLink: () => {
      if (failed) {
        return memberLink({ greeting: { ...GREETING, hasPicture: true } })
      }
      failed = true
      return new Failure('database on fire')
    },
  })
  await page.route(`**/api/thank-you-greeting-picture/${CODE}`, (route) =>
    route.fulfill({ body: Buffer.from(FACE, 'base64'), contentType: 'image/jpeg' }),
  )
  await page.goto(`redeem/${CODE}`)

  const again = page.getByRole('button', { name: text('wait.retry') })
  await expect(again).toBeVisible()
  // past the wait after a failure (Resource.getMinAgeMs), or the click asks nothing
  await page.clock.fastForward(1000)
  await again.click()
  const photo = sheet(page).getByTestId('redeem-thanks-paper-photo')
  await expect(photo).toHaveJSProperty('complete', true)
  // complete is also a picture that broke: decoded, it has a width
  expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
})

test('asks again for a greeting photo that did not come', async ({ page, graphql }, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet leaves the frame empty')
  graphql.answer({
    queryTransactionLink: memberLink({ greeting: { ...GREETING, hasPicture: true } }),
  })
  let refused = false
  await page.route(`**/api/thank-you-greeting-picture/${CODE}`, (route) => {
    if (refused) {
      return route.fulfill({ body: Buffer.from(FACE, 'base64'), contentType: 'image/jpeg' })
    }
    refused = true
    return route.abort()
  })
  await page.goto(`redeem/${CODE}`)

  await sheet(page)
    .getByRole('button', { name: text('wait.retry') })
    .click()
  const photo = sheet(page).getByTestId('redeem-thanks-paper-photo')
  await expect(photo).toHaveJSProperty('complete', true)
  // complete is also a picture that broke: decoded, it has a width
  expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
})

test('opens another link as a page of its own, also without a reload', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet asks for every link anew')
  const OTHER = 'f6e5d4c3b2a1f6e5d4c3b2a1'
  graphql.answer({
    queryTransactionLink: ({ code }: { code: string }) =>
      code === CODE ? memberLink({ deletedAt: '2026-12-02T10:00:00.000Z' }) : memberLink(),
  })
  await page.goto(`redeem/${CODE}`)
  await expect(page.getByTestId('redeem-thanks-deleted')).toBeVisible()

  await page.evaluate((code) => {
    history.pushState(null, '', code)
    dispatchEvent(new PopStateEvent('popstate'))
  }, OTHER)
  await expect(sheet(page)).toBeVisible()
  await expect(page.getByTestId('redeem-thanks-deleted')).toHaveCount(0)
})

test.describe('a guest with an account', () => {
  const HOME = {
    __typename: 'Community',
    foreign: false,
    uuid: '11111111-1111-4111-8111-111111111111',
    name: 'Gradido Entwicklung',
    description: '',
    url: 'http://localhost/api/',
  }
  const WIEN = {
    ...HOME,
    foreign: true,
    uuid: '22222222-2222-4222-8222-222222222222',
    name: 'Gradido Wien',
    url: 'https://wien.example/api/',
  }

  test('is asked where it is, and led to the sign-in here or to the other community', async ({
    page,
    graphql,
  }, info) => {
    graphql.answer({
      // the old wallet takes the link's community from the link
      queryTransactionLink: memberLink({ communities: [HOME, WIEN] }),
      reachableCommunities: [HOME, WIEN],
    })
    await page.goto(`redeem/${CODE}`)
    const toggle = page.getByTestId('redeem-thanks-have-account')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByTestId('redeem-thanks-where-account')).toHaveText(
      text('redeem-thanks.where-account'),
    )
    await expect(page.getByTestId('redeem-thanks-other-community')).toBeVisible()
    await expect(page.getByTestId('redeem-thanks-sign-in')).toHaveAttribute(
      'href',
      new RegExp(`/login/${CODE}$`),
    )
    await samePicture(page, info, 'redeem-where-account')
    await page.getByRole('button', { name: HOME.name }).click()
    await page.getByRole('menuitem', { name: WIEN.name }).click()
    await expect(page.getByTestId('redeem-thanks-forward')).toHaveAttribute(
      'href',
      `https://wien.example/redeem/${CODE}?codeCommunityUuid=${HOME.uuid}`,
    )
    await samePicture(page, info, 'redeem-other-community')
  })

  test('of a link of another community is led to the sign-in at once', async ({
    page,
    graphql,
  }) => {
    graphql.answer({
      queryTransactionLink: memberLink({
        __typename: 'ForeignTransactionLink',
        code: CODE,
        senderCommunity: { foreign: true, name: WIEN.name, url: WIEN.url, uuid: WIEN.uuid },
        picture: null,
      }),
    })
    await page.goto(`redeem/${CODE}?codeCommunityUuid=${WIEN.uuid}`)
    await expect(page.getByTestId('redeem-thanks-have-account')).toHaveAttribute(
      'href',
      /\/login\//,
    )
  })
})
