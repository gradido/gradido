// AI-GENERATED — not an architecture reference

import type { Page } from '@playwright/test'
import { devices } from '@playwright/test'
import { BIBI, BOB, tokenOf } from '../test/member'
import { expect, Failure, settled, test } from './fixtures/graphql'
import { samePicture } from './fixtures/picture'
import { BIBI_TOKEN, bibi, landAt, signIn, signInAndLandAt } from './fixtures/session'
import { text } from './fixtures/texts'

const toast = '.gdd-toaster-body'

test('offers the sign-in, and takes nothing before something is entered', async ({
  page,
  // asked for so that it answers: a request nobody expected fails the spec
  graphql: _backend,
}, info) => {
  await page.goto('login')

  await expect(page.getByTestId('forgot-password-link')).toBeVisible()
  await expect(page.locator('form button[type="submit"]')).toBeDisabled()
  // on a desk and on Android: nothing until the browser offers to install (see below)
  await expect(page.getByTestId('home-screen-hint')).toHaveCount(0)
  await samePicture(page, info, 'login')
})

test('tells a browser too old for the wallet so, instead of an empty page', async ({
  page,
  graphql: _backend,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet has no such note')
  const note = page.locator('#browser-too-old')
  await page.goto('login')
  await expect(page.locator('#email-input-field')).toBeVisible()
  await expect(note).toBeHidden()
  // a browser that parses the wallet but lacks what it uses
  await page.addInitScript(() => {
    // @ts-expect-error: taken away, as an older browser does not have it
    delete Array.prototype.at
  })
  await page.reload()
  await expect(note).toContainText('Your browser is too old for the Gradido wallet')
  await expect(page.locator('body > #app')).toBeHidden()
})

test('the start of the wallet leads to the sign-in', async ({ page, graphql: _backend }) => {
  await page.goto('')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('#email-input-field')).toBeVisible()
})

test('signs in with address and password, and goes on to the overview', async ({
  page,
  graphql,
}) => {
  await page.goto('login')
  await signInAndLandAt(page, graphql, /\/overview$/)
  expect(graphql.sentFor('login')[0].variables).toMatchObject({
    email: 'bibi@bloxberg.de',
    password: 'Aa12345_',
  })
  // the token the answer carried is the session's, where both apps read it
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('auth-token') ?? '{}'))
  expect(kept.token).toBe(BIBI_TOKEN)
})

// "Angemeldet bleiben": empty until ticked; the box empty, the sign-in above asks for nothing more
// The old wallet asks for the token after the sign-in, the new one with it (`login`'s keepSignedIn).
test('keeps the member signed in beyond the hour where the box is ticked', async ({
  page,
  graphql,
}, info) => {
  const old = info.project.name.startsWith('old')
  graphql.answer({ startLiteSession: 'lite_bibi' })
  await page.goto('login')
  await expect(page.locator('#keepSignedIn')).not.toBeChecked()
  await page.locator('label[for="keepSignedIn"]').click()
  await expect(page.locator('#keepSignedIn')).toBeChecked()
  await signInAndLandAt(
    page,
    graphql,
    /\/overview$/,
    old ? bibi() : bibi({ liteToken: 'lite_bibi' }),
  )
  if (old) {
    expect(graphql.sentFor('startLiteSession')).toHaveLength(1)
  } else {
    expect(graphql.sentFor('login')[0].variables).toMatchObject({ keepSignedIn: true })
  }
  // in the key both wallets read, beside the session of the hour and not in it
  const kept = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('gradido-lite-token') ?? 'null'),
  )
  expect(kept).toEqual({ token: 'lite_bibi', member: BIBI })
})

// The line under the fields starts and ends where the text in a field does, a little below the
// fields (Bernd, 06.12.2026). On a desk the link stands at the line's end; where it wraps, under
// the box.
test('lines up "Angemeldet bleiben" and the forgotten password with the text in the fields', async ({
  page,
  graphql: _backend,
}) => {
  await page.goto('login')
  await expect(page.getByTestId('forgot-password-link')).toBeVisible()
  const where = await page.evaluate(() => {
    const box = (selector: string) => {
      const element = document.querySelector(selector) as HTMLElement
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        textStart: rect.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft),
        // mirrored: at the right the eye takes the padding, the field's inset stays the left one
        textEnd: rect.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingLeft),
      }
    }
    return {
      email: box('#email-input-field'),
      password: box('input[type="password"]'),
      check: box('#keepSignedIn'),
      label: box('label[for="keepSignedIn"]'),
      link: box('[data-test="forgot-password-link"]'),
    }
  })
  expect(where.check.left).toBeCloseTo(where.email.textStart, 0)
  // the line's top is the label's: 8 px below the field above it
  expect(where.label.top - where.password.bottom).toBeCloseTo(8, 0)
  if (where.link.top > where.label.bottom - 1) {
    expect(where.link.left).toBeCloseTo(where.check.left, 0)
  } else {
    expect(where.link.right).toBeCloseTo(where.password.textEnd, 0)
  }
})

test('does not ask for the sign-in again where the wallet starts with a session', async ({
  page,
  graphql,
}) => {
  await page.goto('login')
  await signInAndLandAt(page, graphql, /\/overview$/)
  await landAt(page, graphql, /\/overview$/, () => page.goto('login'))
  await landAt(page, graphql, /\/overview$/, () => page.goto(''))
})

test('signs in as nobody, whatever token of a session before lies on the device', async ({
  page,
  graphql,
}) => {
  // Bob's session, run out: with it the server would judge the answer by Bob's role. Received
  // long ago: the wallet counts its second of life from `at`, which ran out before the test
  const left = tokenOf(BOB, { iat: 1, exp: 2 })
  await page.addInitScript((token) => {
    localStorage.setItem('auth-token', JSON.stringify({ token, at: 0 }))
  }, left)
  await page.goto('login')
  const sent = page.waitForRequest(
    (request) =>
      request.url().endsWith('/api/login') || (request.postData()?.includes('login(') ?? false),
  )
  await signInAndLandAt(page, graphql, /\/overview$/)
  expect((await sent).headers().authorization ?? '').toBe('')
})

test('is sent by Enter', async ({ page, graphql }) => {
  graphql.answer({ login: bibi() })
  graphql.renewToken(BIBI_TOKEN)
  await page.goto('login')
  await page.locator('#email-input-field').fill('bibi@bloxberg.de')
  await page.locator('#password-input-field').fill('Aa12345_')
  await expect(page.locator('form button[type="submit"]')).toBeEnabled()
  await landAt(page, graphql, /\/overview$/, () =>
    page.locator('#password-input-field').press('Enter'),
  )
  expect(graphql.sentFor('login')).toHaveLength(1)
})

test('goes on to the page that was asked for before the sign-in, with its query', async ({
  page,
  graphql,
}) => {
  // what the page itself asks is not this spec's
  graphql.letGo(['reachableCommunities', 'user'])
  await page.goto('send/Gradido%20Entwicklung/bibi?amount=5')
  await expect(page).toHaveURL(/\/login$/)
  await signInAndLandAt(page, graphql, /\/send\/Gradido%20Entwicklung\/bibi\?amount=5$/)
})

// a short address leads to its page first, with what it carries, and the sign-in goes on there
test('goes on to the page a short address leads to, with its query and hash', async ({
  page,
  graphql,
}) => {
  // what the page itself asks is not this spec's
  graphql.letGo(['creationGroups', 'suggestedCreationGroup'])
  await page.goto('support?from=mail#some-anchor')
  await expect(page).toHaveURL(/\/login$/)
  await signInAndLandAt(page, graphql, /\/support\/write\?from=mail#some-anchor$/)
})

// Mithril reads the address as a template: two colons with a name between, and it would throw
test('goes to the overview where the page asked for is no address of ours', async ({
  page,
  graphql,
}, info) => {
  test.skip(info.project.name.startsWith('old'), 'the old wallet goes on to that address')
  await page.goto('send/Gradido%20Entwicklung/bibi?at=10:30:00')
  await expect(page).toHaveURL(/\/login$/)
  await signInAndLandAt(page, graphql, /\/overview$/)
})

test('goes on to the link whose code the address of the sign-in carries', async ({
  page,
  graphql,
}) => {
  // what the page itself asks is not this spec's
  graphql.letGo(['queryTransactionLink'])
  await page.goto('login/0123456789abcdef0123c0de')
  await signInAndLandAt(page, graphql, /\/redeem\/0123456789abcdef0123c0de$/)
})

test('says so where address and password fit no account', async ({ page, graphql }) => {
  await page.goto('login')
  await signIn(page, graphql, new Failure('No user with this credentials'))

  await expect(page.locator(toast)).toHaveText(text('error.no-user'))
  // the form stays, with what was typed, and can be sent again
  await expect(page.locator('#email-input-field')).toHaveValue('bibi@bloxberg.de')
  await expect(page.locator('form button[type="submit"]')).toBeEnabled()
  await expect(page).toHaveURL(/\/login$/)
})

test('says what the server said where it is none of the sentences known', async ({
  page,
  graphql,
}) => {
  await page.goto('login')
  await signIn(page, graphql, new Failure('database on fire'))
  await expect(page.locator(toast)).toHaveText(`${text('error.unknown-error')} database on fire`)
})

// The two sentences are the backend's (`signIn`, backend/src/server/api/login.ts): one half of a contract.
for (const [sentence, subtitle] of [
  ['The Users email is not validate yet', 'message.activateEmail'],
  ['The User has not set a password yet', 'message.unsetPassword'],
] as const) {
  test(`leads to a new password where the server says "${sentence}"`, async ({
    page,
    graphql,
  }, info) => {
    await page.goto('login')
    await signIn(page, graphql, new Failure(sentence))

    await expect(page.locator(toast)).toHaveText(text('error.no-account'))
    await expect(page.locator('.test-message-headline')).toHaveText(text('message.errorTitle'))
    await expect(page.locator('.test-message-subtitle')).toHaveText(text(subtitle))
    await expect(page.locator('#email-input-field')).toHaveCount(0)
    if (subtitle === 'message.activateEmail') {
      // without the toast, which goes by itself
      await expect(page.locator(toast)).toHaveCount(0, { timeout: 10_000 })
      await samePicture(page, info, 'login-message')
    }
    await page.locator('.test-message-button').click()
    await expect(page).toHaveURL(/\/forgot-password$/)
  })
}

test('leads to the forgotten password and to the registration', async ({
  page,
  graphql: _backend,
}) => {
  await page.goto('login')
  await page.getByTestId('forgot-password-link').click()
  await expect(page).toHaveURL(/\/forgot-password$/)

  await page.goto('login')
  await page
    .locator('.login-form')
    .getByRole('link', { name: text('signup') })
    .click()
  await expect(page).toHaveURL(/\/register$/)
})

// Safari has no button for the home screen, unlike Chrome: the way is shown under the form
// (Bernd, 05.12.2026), in every project with the name of an iPhone.
test.describe('on an iPhone, in a tab', () => {
  test.use({ userAgent: devices['iPhone 15'].userAgent })

  test('shows the way onto the home screen until it is closed on the device', async ({
    page,
    graphql: _backend,
  }, info) => {
    await page.goto('login')
    const hint = page.getByTestId('home-screen-hint')
    await expect(hint).toContainText(text('homeScreen.title'))
    await expect(hint).toContainText(text('homeScreen.share'))
    await expect(hint).toContainText(text('homeScreen.add'))
    await expect(hint).toContainText(text('homeScreen.after'))
    await samePicture(page, info, 'login-home-screen-hint')

    await hint.getByRole('button', { name: text('homeScreen.close') }).click()
    await expect(hint).toHaveCount(0)
    // the sign-in stays as it was
    await expect(page.locator('#email-input-field')).toBeVisible()
    await page.reload()
    await expect(page.locator('#email-input-field')).toBeVisible()
    await expect(hint).toHaveCount(0)
  })

  test('closes for this page where the device cannot keep it', async ({
    page,
    graphql: _backend,
  }) => {
    // storage over its quota, for the hint's entry only
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === 'gradido-home-screen-hint-closed') {
          throw new DOMException('over quota', 'QuotaExceededError')
        }
        setItem.call(this, key, value)
      }
    })
    await page.goto('login')
    const hint = page.getByTestId('home-screen-hint')
    await hint.getByRole('button', { name: text('homeScreen.close') }).click()
    await expect(hint).toHaveCount(0)
    // nothing was kept: back at the next visit
    await page.reload()
    await expect(hint).toBeVisible()
  })

  test('shows nothing in the app of the home screen itself', async ({
    page,
    graphql: _backend,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: true })
    })
    await page.goto('login')
    await expect(page.locator('#email-input-field')).toBeVisible()
    await expect(page.getByTestId('home-screen-hint')).toHaveCount(0)
  })
})

// In the browser another app brings for its links, neither Safari's steps nor Chrome's offer work:
// the hint sends the member to the real browser instead (Bernd, 06.12.2026).
test.describe('in the browser of another app', () => {
  test.describe('on an iPhone', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 385.0.0.38.81 (iPhone15,2; iOS 18_5; de_DE; de; scale=3.00; 1179x2556; 734297648)',
    })

    test('sends the member to Safari instead of showing its steps', async ({
      page,
      graphql: _backend,
    }, info) => {
      await page.goto('login')
      const hint = page.getByTestId('home-screen-hint')
      await expect(hint).toContainText(text('homeScreen.title'))
      await expect(hint).toContainText(text('homeScreen.openInSafari'))
      await expect(hint).not.toContainText(text('homeScreen.share'))
      await samePicture(page, info, 'login-in-app-browser')
    })
  })

  test.describe('on Android', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36 Instagram 358.0.0.51.97 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 7; panther; panther; de_DE; 667458301)',
    })

    test('sends the member to the browser, where nothing showed before', async ({
      page,
      graphql: _backend,
    }) => {
      await page.goto('login')
      const hint = page.getByTestId('home-screen-hint')
      await expect(hint).toContainText(text('homeScreen.openInBrowser'))
      await hint.getByRole('button', { name: text('homeScreen.close') }).click()
      await expect(hint).toHaveCount(0)
      await page.reload()
      await expect(page.locator('#email-input-field')).toBeVisible()
      await expect(hint).toHaveCount(0)
    })
  })
})

/** What Chrome announces once the page qualifies; its one dialog counts itself in the page. */
const announceInstall = () => {
  const counted = window as unknown as { installDialogs?: number }
  window.dispatchEvent(
    Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => {
        counted.installDialogs = (counted.installDialogs ?? 0) + 1
      },
    }),
  )
}
const installDialogs = (page: Page) =>
  page.evaluate(() => (window as unknown as { installDialogs?: number }).installDialogs ?? 0)

// Chrome and Edge announce that the wallet can be installed, on the desk and on Android: the wallet
// offers it with its own button where the iPhone gets its way (Bernd, 05.12.2026).
test.describe('where the browser offers to install the app', () => {
  test('offers it under the form until its dialog is opened', async ({
    page,
    graphql: _backend,
  }, info) => {
    await page.goto('login')
    await expect(page.locator('#email-input-field')).toBeVisible()
    const hint = page.getByTestId('home-screen-hint')
    await expect(hint).toHaveCount(0)
    // after the page is drawn, as Chrome may announce it
    await page.evaluate(announceInstall)
    await expect(hint).toContainText(text('homeScreen.title'))
    await expect(hint).toContainText(text('homeScreen.installIntro'))
    await samePicture(page, info, 'login-install-offer')

    await hint.getByRole('button', { name: text('homeScreen.install') }).click()
    expect(await installDialogs(page)).toBe(1)
    // the offer holds for one dialog only
    await expect(hint).toHaveCount(0)
  })

  test('offers it where the browser announced it before the page was drawn', async ({
    page,
    graphql: _backend,
  }) => {
    await page.addInitScript(`document.addEventListener('DOMContentLoaded', ${announceInstall})`)
    await page.goto('login')
    await expect(
      page
        .getByTestId('home-screen-hint')
        .getByRole('button', { name: text('homeScreen.install') }),
    ).toBeVisible()
  })

  test('stays closed on the device, offered or not', async ({ page, graphql: _backend }) => {
    await page.goto('login')
    await page.evaluate(announceInstall)
    const hint = page.getByTestId('home-screen-hint')
    await hint.getByRole('button', { name: text('homeScreen.close') }).click()
    await expect(hint).toHaveCount(0)
    expect(await installDialogs(page)).toBe(0)

    await page.reload()
    await expect(page.locator('#email-input-field')).toBeVisible()
    await page.evaluate(announceInstall)
    await settled(page)
    await expect(hint).toHaveCount(0)
  })
})
