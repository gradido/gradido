import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import router from './router'
import routes from './routes'
import { NotFoundPage } from '@/pages/NotFoundPage'
import {
  forgetSupportTicketsMenu,
  setSupportTicketsMenu,
} from '@/composables/useSupportTicketsMenu'
import { useWalletStore } from '@/store/useWalletStore'

// This file checks the full route table, matching included, so it needs the flag
// on — routes.js reads it when the module loads, which is why this has to be a
// hoisted vi.mock rather than an assignment. The flag's own behaviour (on and
// off) is covered in routes.test.js.
vi.mock('@/config', async () => {
  const actual = await vi.importActual('@/config')
  return {
    default: { ...actual.default, MATCHING_ACTIVE: true },
  }
})

vi.mock('vue', async () => {
  const actual = await vi.importActual('vue')
  return {
    ...actual,
    defineComponent: (options) => options,
  }
})

vi.mock('@/pages/Send', () => ({
  Send: { name: 'Send' },
}))

vi.mock('@/pages/Transactions', () => ({
  Transactions: { name: 'Transactions' },
}))

const getComponentName = (component) => {
  if (typeof component === 'object') {
    return (
      component.name ||
      component.displayName ||
      component.__name ||
      (component.setup && component.setup.name) ||
      (component.render && component.render.name)
    )
  }
  return undefined
}

describe('router', () => {
  describe('configuration', () => {
    it('uses createWebHistory', () => {
      expect(router.options.history.constructor.name).toBe('Object')
    })

    it('has empty string as base', () => {
      expect(router.options.history.base).toBe('')
    })

    it('has "active" as linkActiveClass', () => {
      expect(router.options.linkActiveClass).toBe('active')
    })

    describe('scroll behavior', () => {
      const { scrollBehavior } = router.options

      it('returns saved position when given', () => {
        const savedPosition = { left: 100, top: 100 }
        expect(scrollBehavior({}, {}, savedPosition)).toEqual(savedPosition)
      })

      // `el`, the vue-router 4 key. This test used to assert `selector`, which is the
      // vue-router 3 key and was therefore ignored - the test held the defect in place
      // by writing down what it found instead of what should hold.
      it('returns the element to scroll to when hash is given', () => {
        expect(scrollBehavior({ hash: '#to' }, {})).toEqual({ el: '#to' })
      })

      it('returns top left coordinates as default', () => {
        expect(scrollBehavior({}, {})).toEqual({ left: 0, top: 0 })
      })
    })
  })

  describe('routes', () => {
    it('has "/" as default redirect to "/login"', () => {
      const defaultRoute = routes.find((r) => r.path === '/')
      expect(defaultRoute.redirect()).toEqual({ path: '/login' })
    })

    it('has 50 routes defined', () => {
      expect(routes).toHaveLength(50)
    })

    // ZE-020, F12: the layout's greeting is left out on the redeem page, so that what the
    // link holds starts higher on a phone -- there, and on no other door.
    it('leaves the greeting of the layout out on the redeem page only', () => {
      expect(routes.filter((r) => r.meta?.hideGreeting).map((r) => r.path)).toEqual([
        '/redeem/:code',
      ])
    })

    // The settings are one route per area. That is what lets the same pages serve both
    // screen widths -- menu beside the content above 992px, list-then-page below it --
    // and what makes a section linkable from outside.
    describe('the settings areas', () => {
      const settingsRoutes = routes.filter(
        (r) => r.path === '/settings' || r.path.startsWith('/settings/'),
      )

      it('has one route per area, plus the index and the old address', () => {
        expect(settingsRoutes.map((r) => r.path)).toEqual([
          '/settings',
          '/settings/account',
          '/settings/appearance',
          '/settings/gradido-card',
          '/settings/thank-you-card',
          '/settings/visibility',
          '/settings/notifications',
          // Registered whatever the server answers, unlike /settings/communities, which is
          // gated on a build-time flag and is therefore absent here. routes.js says why.
          '/settings/function-tests',
          '/settings/extern',
        ])
      })

      it('guards every area and hands the layout the settings menu', () => {
        for (const route of settingsRoutes.filter((r) => !r.redirect)) {
          expect(route.meta.requiresAuth).toBe(true)
          expect(route.meta.settingsChrome).toBe(true)
        }
      })

      /**
       * ⭐ Every area writes "Settings" above itself. It was left out at first to save a
       * heading's height on the phone -- and at the device that was the wrong trade: without
       * it the settings looked like any other page and one hardly noticed one was in them.
       * (Bernd, 22.08.2026, after using it.)
       */
      it('names the same pageTitle everywhere, so every area says where one is', () => {
        for (const route of settingsRoutes.filter((r) => !r.redirect)) {
          expect(route.meta.pageTitle).toBe('settings')
        }
      })

      /**
       * Five entries in the news file point at the old address, and printed or mailed links
       * keep arriving. ⛔ It has to resolve in EVERY configuration: where HumHub is not
       * switched on the circles area is not registered, so a redirect straight to it would
       * land on "not found" -- and before this rebuild the same link opened the settings.
       * The flag is off under test, which is the case that would have broken.
       */
      it('keeps the old /settings/extern address alive, wherever it can land', () => {
        const old = routes.find((r) => r.path === '/settings/extern')
        expect(old.redirect()).toEqual({ path: '/settings' })
      })

      // ⛔ Not merely hidden from the menu: without HumHub the page would stand empty and
      // still be reachable by typing the address. The flag is off under test.
      it('does not register the circles area while HumHub is switched off', () => {
        expect(routes.find((r) => r.path === '/settings/communities')).toBeUndefined()
      })
    })

    const testRoute = (path, expectedName, requiresAuth = true) => {
      describe(path, () => {
        const route = routes.find(
          (r) => r.path === path || (r.path.startsWith(path) && r.path.endsWith('?')),
        )

        if (requiresAuth) {
          it('requires authorization', () => {
            expect(route.meta.requiresAuth).toBe(true)
          })
        } else {
          // Passing `false` used to assert nothing at all, so a route that quietly became
          // guarded would still have passed here. On the public ones that flag is not a
          // detail: it decides whether somebody without an account gets through, and on
          // /u/:alias it also decides the layout -- App.vue picks it from this one field.
          it('does not require authorization', () => {
            expect(route.meta?.requiresAuth).not.toBe(true)
          })
        }

        it(`loads the "${expectedName}" page`, async () => {
          let component = route.component

          // Handle different component definition patterns
          if (typeof component === 'function') {
            const importedModule = await component()
            component = importedModule.default || importedModule
          }

          const componentName = getComponentName(component)

          expect(componentName).toBe(expectedName)
        })
      })
    }
    testRoute('/overview', 'Overview')
    testRoute('/send/:communityIdentifier?/:userIdentifier?', 'Send')
    testRoute('/transactions', 'Transactions')
    testRoute('/contributions', 'Contributions')
    testRoute('/information', 'InfoStatistic')
    testRoute('/gdt', 'Transactions')
    testRoute('/login/:code?', 'Login', false)
    testRoute('/register/:code?', 'Register', false)
    testRoute('/forgot-password', 'ForgotPassword', false)
    testRoute('/register-community', 'RegisterCommunity', false)
    // Where a host builds the link for their project. Public: a host needs no account for it,
    // and without `requiresAuth` it stands in the layout of the sign-in pages (App.vue).
    testRoute('/project-matching', 'EventMatchingBuilder', false)
    testRoute('/reset-password/:optin', 'ResetPassword', false)
    testRoute('/email-change/revoke/:changeCode', 'EmailChange', false)
    testRoute('/email-change/:changeCode', 'EmailChange', false)
    testRoute('/checkEmail/:optin/:code?', 'ResetPassword', false)
    testRoute('/redeem/:code', 'TransactionLink', false)
    // Declared ahead of the catch-all, which used to swallow it: every printed QR code on a
    // Gradido card landed on "page not found". Public on purpose -- a phone camera opens the
    // default browser, so most visitors arrive logged out.
    testRoute('/u/:alias', 'PublicProfile', false)
    // The entrance of such a link. Public for the same reason: it arrives out of a mail or off
    // a slide, in a browser that is mostly not signed in.
    testRoute('/project', 'EventMatchingLanding', false)

    // ⛔ The links made under the first name stand in mails, on slides and in QR codes, and have
    // to work for good. Their address is the same page: under its name, which the guard reads
    // (guards.js), with its meta, which the bar above the page reads (useAuthLinks), and it stays
    // what the browser shows.
    it.each([['/project'], ['/event']])('opens the entrance at %s, query and all', (path) => {
      const resolved = router.resolve(`${path}?interest=Kongress%20X&remote=0`)

      expect(resolved.name).toBe('EventMatchingLanding')
      expect(resolved.path).toBe(path)
      expect(resolved.meta.queryStaysBehind).toBe(true)
      expect(resolved.query).toEqual({ interest: 'Kongress X', remote: '0' })
    })
    testRoute('/dk/:code', 'ThankYouCardPayment')
    testRoute('/calculator', 'Calculator')
    testRoute('/scan', 'Scanner')
    testRoute('/my-gradido-card', 'MyGradidoCard')
    testRoute('/my-thank-you-card', 'MyThankYouCard')
    testRoute('/show-friends', 'ShowFriends')

    // The thank-you greeting: for members only, under its own title, and -- like the page it
    // is reached from -- without the right-hand column. ⛔ Not under /send/..., which reads
    // what follows as a community.
    testRoute('/thank-you-greeting', 'ThankYouGreeting')

    it('asks for a sign-in on the thank-you greeting, titles it and gives it no column', () => {
      const route = routes.find((r) => r.path === '/thank-you-greeting')
      expect(route.meta.requiresAuth).toBe(true)
      expect(route.meta.pageTitle).toBe('thank-you-greeting')
      expect(route.meta.rightSide).toBeUndefined()
      expect(routes.filter((r) => r.path.includes('thank-you-greeting'))).toHaveLength(1)
    })

    // ⚠️ The breadcrumb prints `pageTitle.<key>`, and the raw key when there is no text -- the
    // page has no heading of its own, so this one is its title.
    it('gives the page for showing Gradido a title the breadcrumb can resolve', () => {
      const route = routes.find((r) => r.path === '/show-friends')
      expect(route.meta.pageTitle).toBe('show-friends')
    })

    /**
     * ⛔ These two are the ONLY places a member's own codes are shown, and both must stay
     * behind the login. The thank-you card code is a bearer token: a public route would put
     * it one guessed address away from anybody, and the page would hand it out drawn large.
     */
    it.each([
      ['/my-gradido-card', 'my-gradido-card'],
      ['/my-thank-you-card', 'my-thank-you-card'],
    ])(
      'gives %s a page title the breadcrumb can resolve, and its own head on a phone only',
      (path, title) => {
        const route = routes.find((r) => r.path === path)
        // On the desk the title is the page HEADING now -- the breadcrumb prints it -- so an
        // unresolvable key would stand there in large letters.
        expect(route.meta.pageTitle).toBe(title)
        // Not `true`: that would take the navbar, the tools and the heading away on the desk
        // as well, and the page would look as if it had left the wallet again.
        expect(route.meta.bareChrome).toBe('phone')
      },
    )

    // Same two assertions as the calculator below, for the same reasons: the raw key
    // would print if the breadcrumb cannot resolve it, and without bareChrome the
    // translucent navbar would sit over the viewfinder.
    it('gives the scanner a page title the breadcrumb can resolve', () => {
      const route = routes.find((r) => r.path === '/scan')
      expect(route.meta.pageTitle).toBe('scanner')
    })

    // On a phone only, like the member's own codes: on the desk the scanner is an ordinary
    // page inside the wallet, and `true` would take the wallet away from around it again.
    it('lets the scanner bring its own head on a phone', () => {
      const route = routes.find((r) => r.path === '/scan')
      expect(route.meta.bareChrome).toBe('phone')
    })

    // No heading on purpose: on the desk the breadcrumb would print it over the keypad, and
    // the calculator takes the heading's place instead (Bernd, 08.10.2026). A route without
    // `pageTitle` prints none -- and not the raw key either, breadcrumb.spec.js holds that.
    it("gives the calculator no heading, and the heading's place", () => {
      const route = routes.find((r) => r.path === '/calculator')
      expect(route.meta.pageTitle).toBeUndefined()
      expect(route.meta.contentAtHeading).toBe(true)
    })

    /**
     * ⚠️ bareChrome is what gives the calculator the whole screen on a phone -- without it
     * the translucent navbar sits exactly over the total, which is the number two people
     * read at arm's length. The layout only drops its chrome for routes that carry the flag.
     * On a phone only: on the desk the calculator stands inside the wallet like the scanner.
     */
    it('lets the calculator bring its own head on a phone', () => {
      const route = routes.find((r) => r.path === '/calculator')
      expect(route.meta.bareChrome).toBe('phone')
    })

    // The order is the whole point, and `routes.find` cannot see it. This is the regression
    // that made every printed QR code land on "page not found": the address route did not
    // exist, so /u/... fell into the catch-all. A route declared after it would do the same,
    // and nothing else in this file would notice.
    it('declares the public profile ahead of the catch-all', () => {
      const profile = routes.findIndex((r) => r.path === '/u/:alias')
      const catchAll = routes.findIndex((r) => r.name === 'NotFound')

      expect(profile).toBeGreaterThanOrEqual(0)
      expect(profile).toBeLessThan(catchAll)
    })
    // Declared ahead of /matching/:tab, so this must not fall through to Matching.
    testRoute('/matching/karte', 'MatchingMap')
    testRoute('/matching/member/:gradidoID', 'MemberMatching')

    /**
     * "Kontakte & Chat" has a tab in its address (Bernd, 31.12.2026). The mails, the way back from
     * the send form and a start all name the page without one, and with whom to open.
     */
    describe('the tabs of the contacts', () => {
      const contacts = createRouter({
        history: createMemoryHistory(),
        routes: routes
          .filter((r) => r.path.startsWith('/contacts') || r.path === '/:catchAll(.*)')
          .map((r) => ({ ...r, component: { render: () => null } })),
      })

      it.each([
        ['/contacts', '/contacts/all'],
        ['/contacts?with=anna&community=home', '/contacts/all?with=anna&community=home'],
        ['/contacts?group=cafe', '/contacts/all?group=cafe'],
        ['/contacts/people', '/contacts/people'],
        ['/contacts/groups', '/contacts/groups'],
      ])('%s leads to %s', async (from, to) => {
        await contacts.push(from)
        expect(contacts.currentRoute.value.fullPath).toBe(to)
        expect(contacts.currentRoute.value.meta).toEqual({
          requiresAuth: true,
          pageTitle: 'contacts',
        })
      })

      it('knows no other tab', () => {
        const matched = (path) => contacts.resolve(path).matched.map((r) => r.path)
        expect(matched('/contacts/nobody')).toEqual(['/:catchAll(.*)'])
      })
    })

    describe('contributions without tab parameter', () => {
      it('redirects to contribute tab', () => {
        const route = routes.find((r) => r.path === '/contributions')
        expect(route.redirect()).toEqual({ path: '/contributions/contribute' })
      })
    })

    /**
     * "Support" in the menu leads to /support, and the tab is chosen there (K5, SUA-024 1 b):
     * "Meine Anfragen" where a question back waits for the member or where new requests are
     * switched off, else "Schreiben". The switch not known yet reads as on.
     */
    describe('support without tab parameter', () => {
      const redirectOf = () => routes.find((r) => r.path === '/support').redirect()

      beforeEach(() => {
        setActivePinia(createPinia())
      })
      afterEach(() => {
        forgetSupportTicketsMenu()
      })

      it('goes to "Schreiben" while nothing waits and the switch is not known yet', () => {
        expect(redirectOf()).toEqual({ path: '/support/write' })
      })

      it('goes to "Schreiben" while new requests are on and a request is only open', () => {
        useWalletStore().setSupportTicketsActive(true)
        setSupportTicketsMenu({ active: true, inProgress: 0, unfinished: 2 })
        expect(redirectOf()).toEqual({ path: '/support/write' })
      })

      it('goes to "Meine Anfragen" where a question back waits', () => {
        setSupportTicketsMenu({ active: true, inProgress: 1, unfinished: 1 })
        expect(redirectOf()).toEqual({ path: '/support/my-requests' })
      })

      it('goes to "Meine Anfragen" while new requests are switched off', () => {
        useWalletStore().setSupportTicketsActive(false)
        expect(redirectOf()).toEqual({ path: '/support/my-requests' })
      })
    })

    /**
     * The old address of "Information" leads to the third tab of "Support" while the menu says
     * "Support", and stays the page it was while new requests are switched off (K5).
     */
    describe('the old address of "Information"', () => {
      const enter = () => routes.find((r) => r.path === '/information').beforeEnter()

      beforeEach(() => {
        setActivePinia(createPinia())
      })

      it('leads to the tab while the switch is not known yet', () => {
        expect(enter()).toEqual({ path: '/support/information' })
      })

      it('leads to the tab while new requests are on', () => {
        useWalletStore().setSupportTicketsActive(true)
        expect(enter()).toEqual({ path: '/support/information' })
      })

      it('stays the page it was while they are off', () => {
        useWalletStore().setSupportTicketsActive(false)
        expect(enter()).toBe(true)
      })
    })

    describe('not found page', () => {
      it('renders the "NotFound" page', () => {
        const notFoundRoute = routes.find(
          (r) => r.path === '/:pathMatch(.*)*' || r.path === '/:catchAll(.*)' || r.path === '*',
        )
        expect(notFoundRoute).toBeDefined()
        expect(notFoundRoute.component).toEqual(NotFoundPage)
      })
    })
  })

  /**
   * ⛔ The blind spot that let a whole family of broken links ship: everything above compares
   * route PATHS as strings and never asks the router to resolve anything. A link that names a
   * route it cannot satisfy - a required parameter nobody supplies, a parameter the target
   * does not have - looks exactly like a working one until somebody clicks it, and then it
   * either throws out of the click handler or silently drops what it was carrying.
   *
   * So these ask the real router, with the real route table.
   */
  describe('the targets the wallet actually links to', () => {
    it('sends a member without a password somewhere that exists', () => {
      // Login.vue used to name `ResetPassword` here.
      expect(router.resolve({ name: 'ForgotPassword' }).fullPath).toBe('/forgot-password')
    })

    it('refuses a target whose required parameter nobody supplies', () => {
      // The proof that the old target was unreachable: it does not fail softly, it throws.
      expect(() => router.resolve({ name: 'ResetPassword' })).toThrow(/optin/)
    })

    it('carries the reason for landing on the forgot-password page', () => {
      const resolved = router.resolve({
        name: 'ForgotPasswordComingFrom',
        params: { comingFrom: 'reset-password' },
      })
      expect(resolved.params.comingFrom).toBe('reset-password')
      // Naming the parameterless route instead - as ResetPassword.vue did - loses it.
      expect(
        router.resolve({ name: 'ForgotPassword', params: { comingFrom: 'x' } }).params,
      ).toEqual({})
    })

    /**
     * ⛔ The other side of the rule below: on these four routes `code` is the SAME thing, a
     * redeem code, and it is passed from one to the next under that name (`useAuthLinks` hands
     * on the params the target route declares). The confirmation mail of a registration over a transaction link opens
     * `/checkEmail/<optin>/<code>`; from there it goes over the login to the redeem page.
     * Rename the parameter on one of them, or stop a page from handing it on, and the link
     * somebody registered for is never redeemed.
     */
    it('carries a redeem code from the confirmation mail over the login to the redeem page', () => {
      const checkEmail = router.resolve('/checkEmail/123456/abcdef0123')
      expect(checkEmail.name).toBe('CheckEmail')

      const login = router.resolve({ name: 'Login', params: { code: checkEmail.params.code } })
      expect(login.fullPath).toBe('/login/abcdef0123')

      const redeem = router.resolve({ name: 'Redeem', params: { code: login.params.code } })
      expect(redeem.fullPath).toBe('/redeem/abcdef0123')
    })

    it('carries a redeem code from the redeem page over the registration', () => {
      const redeem = router.resolve('/redeem/abcdef0123')

      const register = router.resolve({ name: 'Register', params: { code: redeem.params.code } })
      expect(register.fullPath).toBe('/register/abcdef0123')
    })

    it('never lets a mail-link route call its parameter :code', () => {
      // routes.js writes this rule as a comment because of PR #3798: `/login/:code?` reads
      // `code` as a redeem code, so a link built from a mail-link route would hand the login
      // page one. Here it is as a check rather than a hope.
      const mailLinkRoutes = routes.filter(
        (r) => r.path.startsWith('/email-change/') || r.path.startsWith('/confirm-email/'),
      )
      expect(mailLinkRoutes.length).toBeGreaterThan(0)
      for (const route of mailLinkRoutes) {
        expect(route.path).not.toContain(':code')
      }
    })
  })
})
