import { mount } from '@vue/test-utils'
import { keepSignedIn } from '@test/keptSignedIn'
import { passwordWindowOpen } from '@/composables/usePasswordConfirmation'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { nextTick, ref } from 'vue'
import { DashboardLayout } from './DashboardLayout'
import { walletStore } from '@test/walletStore'
import { useWalletStore } from '@/store/useWalletStore'
import { createRouter, createWebHistory } from 'vue-router'
import routes from '@/routes/routes'
import { useQuery } from '@vue/apollo-composable'
import flushPromises from 'flush-promises'
import { forgetAllMemberAvatars, storedMemberAvatar } from '@/composables/useMemberAvatars'
import { forgetViewport } from '@/composables/useViewport'
import { transactionsUserCountQuery } from '@/graphql/transactions.graphql'
import { LAST_TRANSACTIONS_PAGE_SIZE } from '@/constants'
import { FirstCreation } from '@/components/FirstCreation'
import { EventMatchingHomeInvitation } from '@/components/EventMatchingHomeInvitation'
import CONFIG from '@/config'
import { forgetWayBack, rememberWayBack, wayBackFor } from '@/utils/adminWayBack'
import {
  forgetSupportTicketsMenu,
  setSupportTicketsMenu,
} from '@/composables/useSupportTicketsMenu'

// `fileURLToPath`, not `new URL(...)`: jsdom brings its own `URL`, which node rejects.
const here = dirname(fileURLToPath(import.meta.url))

const toastErrorSpy = vi.fn()

vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({
    toastError: toastErrorSpy,
  }),
}))

const mockRefetchFn = vi.fn()
const mockMutateFn = vi.fn()
const mockApolloQuery = vi.fn(() => Promise.resolve({ data: { memberAvatars: [] } }))
let onErrorHandler
let onResultHandler
const mockQueryResult = ref(null)
const loading = ref(false)

// ⚠️ The zoom composable builds its labels through `i18n.global.t`, because a composable is
// not a setup scope. This file replaces the whole `vue-i18n` module, so `@/i18n` would find
// no `createI18n` to call -- mocked here rather than widened above, so the vue-i18n stub
// keeps saying only what this component asks of it.
vi.mock('@/i18n', () => ({
  default: { global: { t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key) } },
}))

vi.mock('@vue/apollo-composable', () => ({
  useQuery: vi.fn(() => ({
    refetch: mockRefetchFn,
    result: mockQueryResult,
    onResult: (handler) => {
      onResultHandler = handler
    },
    onError: (handler) => {
      onErrorHandler = handler
    },
    loading,
  })),
  useLazyQuery: vi.fn(() => ({
    refetch: mockRefetchFn,
    result: mockQueryResult,
    onResult: (handler) => {
      onResultHandler = handler
    },
    onError: (handler) => {
      onErrorHandler = handler
    },
    loading,
  })),
  useApolloClient: vi.fn(() => ({ client: { query: mockApolloQuery } })),
  useMutation: vi.fn(() => ({
    mutate: mockMutateFn,
    onDone: vi.fn(),
    onError: vi.fn(),
  })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key) => key,
    d: (value) => value,
    n: (value) => value,
    // The footer is TSX now and reads the language here, where its template read `$i18n`.
    locale: { value: 'en' },
  }),
  // ShowFriendsTile imports the component for its sentence with a slot in it.
  I18nT: { name: 'I18nT', render: () => null },
}))

/**
 * The chat's beat (useChatUpdates) -- its own spec measures what it asks and when. Here only
 * the layout's half: it starts the beat with the layout and stops it when the layout goes.
 */
const chatBeat = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))
vi.mock('@/composables/useChatUpdates', async () => {
  const { ref: vueRef } = await import('vue')
  return {
    startChatUpdates: (...args) => chatBeat.start(...args),
    stopChatUpdates: (...args) => chatBeat.stop(...args),
    chatUnreadConversations: vueRef(0),
    onChatMessages: () => () => {},
    pollChatNow: async () => {},
  }
})

/** The number on the app's icon (useAppBadge) -- its own spec adds it up; here only that it starts. */
const appBadge = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useAppBadge', () => ({ useAppBadge: appBadge }))

const router = createRouter({
  history: createWebHistory(),
  routes,
})

describe('DashboardLayout', () => {
  let wrapper
  let store
  let logoutSpy
  let routerPushSpy

  // ⚠️ `gradidoID` is what the remembered column choice is filed under, and it is null by
  // default here on purpose: that is the state a layout mounted inside the gap between the
  // token and the login answer is really in, and nothing may be remembered then.
  const createWalletStore = (gradidoID = null) => {
    logoutSpy = vi.fn()
    const pinia = walletStore({
      firstName: 'User',
      lastName: 'Example',
      token: 'valid-token',
      role: null,
      gradidoID,
      // No session clock: the clock keeps ticking idle until a test gives it an end. With null
      // it would read the session as over at once and stop for good.
      tokenTime: undefined,
    })
    useWalletStore(pinia).logout = logoutSpy
    return pinia
  }

  /**
   * ⚠️ `stubs` is an override, because `RouterLink: true` renders NO SLOT. Anything a link
   * carries -- an icon, a label -- is invisible to a test through the default stub, and a
   * `find` inside one comes back empty in a way that reads exactly like "it is not there".
   * A test that needs to see inside a link passes a stub that renders its children.
   */
  const createWrapper = (stubs = {}, gradidoID = null) => {
    store = createWalletStore(gradidoID)
    routerPushSpy = vi.spyOn(router, 'push')
    return mount(DashboardLayout, {
      global: {
        plugins: [store, router],
        stubs: {
          RouterLink: true,
          RouterView: true,
          // ⚠️ The layout is TSX now and imports the grid itself. In this file a row and a column
          // were never registered and stood in the page as `brow` and `bcol` elements carrying
          // what they were given (`cols`, their classes) -- which the tests below read. So they
          // stay such elements.
          BRow: { template: '<brow><slot /></brow>' },
          BCol: { template: '<bcol><slot /></bcol>' },
          LastTransactions: true,
          Navbar: true,
          Sidebar: true,
          MobileSidebar: true,
          // ⚠️ The settings menu asks two queries of its own (the thank you card's state).
          // Left un-stubbed they land in this file's shared useQuery spy and are counted as
          // picture requests -- twelve tests about member avatars fell over them.
          SettingsMenu: true,
          Breadcrumb: true,
          ContentHeader: true,
          RightSide: true,
          SkeletonOverview: true,
          // ⚠️ Asks the account through `useApolloClient` (this file's shared `mockApolloQuery`),
          // which other cases here count. Its own spec mounts it; here only its place counts.
          EventMatchingHomeInvitation: true,
          'fade-transition': true,
          // Last, so a caller can override ANY of them and not only RouterLink. Spread
          // first, an override was silently ignored for every other name.
          ...stubs,
        },
        mocks: {
          $t: (key) => key,
          $d: (d) => d,
          $n: vi.fn(),
          $i18n: {
            locale: 'en',
          },
        },
      },
    })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    wrapper = createWrapper()
  })

  afterEach(() => {
    // ⚠️ Every test mounts a layout and none took it down again, so they piled up and each
    // one kept listening. Harmless while nothing in here reacted to anything global — and
    // wrong the moment something did: a route change reached FOUR live layouts and the
    // refetch spy counted four calls for one navigation.
    wrapper?.unmount()
    vi.clearAllMocks()
    vi.clearAllTimers()
  })

  /**
   * The chat's one beat (E-017) runs for as long as the signed-in wallet stands -- this layout --
   * and not a moment longer: a layout gone is a member gone, or on the way out.
   */
  describe('the chat beat', () => {
    it("starts once with the layout, on the layout's own client", () => {
      expect(chatBeat.start).toHaveBeenCalledTimes(1)
      expect(chatBeat.start).toHaveBeenCalledWith({ query: mockApolloQuery })
      expect(chatBeat.stop).not.toHaveBeenCalled()
    })

    it("puts the menu's numbers on the app's icon, for the member's store", () => {
      expect(appBadge).toHaveBeenCalledTimes(1)
      expect(appBadge.mock.calls[0][0].$id).toBe('wallet')
    })

    it('stops when the layout goes', () => {
      wrapper.unmount()
      wrapper = null

      expect(chatBeat.stop).toHaveBeenCalledTimes(1)
    })
  })

  /**
   * The settings are a room one enters and leaves. While a settings route is open the menu
   * column carries the settings menu instead of the main one -- that is what makes the arrow
   * "back to account" mean anything, and it keeps the wide screen from showing two menu
   * columns side by side.
   *
   * ⚠️ These use the wrapper the surrounding beforeEach already mounted. A second layout of
   * their own would stay alive through the afterEach of the others and count their route
   * changes twice -- the very pile-up the note below the afterEach describes.
   */
  describe('the menu column on a settings route', () => {
    // A fresh layout starts on the skeleton, and the skeleton has no menu column at all.
    beforeEach(async () => {
      wrapper.vm.skeleton = false
      await nextTick()
    })

    it('carries the settings menu', async () => {
      await router.push('/settings/appearance')
      await nextTick()

      expect(wrapper.find('[data-test="settings-back-to-account"]').exists()).toBe(true)
      expect(wrapper.find('.main-sidebar').exists()).toBe(false)
    })

    it('carries the main menu everywhere else', async () => {
      await router.push('/transactions')
      await nextTick()

      expect(wrapper.find('.main-sidebar').exists()).toBe(true)
      expect(wrapper.find('[data-test="settings-back-to-account"]').exists()).toBe(false)
    })

    /**
     * ⛔ The drawer behind the hamburger renders the very same `Sidebar` component. Swap it
     * there as well and somebody on a phone would open the hamburger inside the settings and
     * find the settings again -- with no way back into the wallet. On a phone the list at
     * /settings is the settings menu; the drawer stays the way out.
     */
    /**
     * ⛔ And the column on the OTHER side goes away. `RightSide` answers `empty` for every
     * /settings route, so it rendered nothing there and still took a quarter of the screen:
     * with the menu that left the content six of twelve columns, and the widest screen gave
     * the settings the least room. It showed worst on the business card, whose contact field
     * stands beside the card and had no width left to type in.
     */
    it('drops the empty right column, so the content gets the room', async () => {
      await router.push('/settings/gradido-card')
      await nextTick()

      expect(wrapper.findComponent({ name: 'RightSide' }).exists()).toBe(false)
    })

    /**
     * ⛔ The tiles in the page heading linked RELATIVELY (`to="transactions"`). From a path
     * ending in a slash -- which a router really hands over, and which the section fix made
     * render this heading for the first time -- vue-router resolves that one segment too
     * deep: `/overview/` + `transactions` is `/overview/transactions`, which matches only
     * the catch-all. That route carries no `requiresAuth`, so App.vue swaps the whole page
     * to AuthLayout and the member is out of the wallet. Four leading slashes.
     */
    it('links out of the page heading by absolute path', async () => {
      await router.push('/overview')
      // ⚠️ The real ContentHeader, because the default stub renders no slots -- and the
      // links under test live inside them, so a stubbed header would report zero and pass.
      const withHeader = createWrapper({ ContentHeader: false })
      withHeader.vm.skeleton = false
      await nextTick()

      const targets = withHeader.findAll('router-link-stub').map((link) => link.attributes('to'))
      // ⚠️ Down BEFORE the assertions, not after. A second layout that outlives a failing
      // test keeps listening and counts the other tests' route changes a second time -- the
      // pile-up the note under the afterEach describes. Injecting the old relative links
      // showed it: one real failure, two unrelated tests dragged down with it.
      withHeader.unmount()

      expect(targets).toContain('/transactions')
      expect(targets.filter((target) => !target.startsWith('/'))).toEqual([])
    })

    /**
     * ⛔ The layout takes the panel from the matched record and passes it on, rather than
     * working it out from the path a second time. That is what lets two routes of one section
     * differ -- `/matching/karte` says `rightSide: null` beside its `bareChrome` while
     * `/matching/:tab` says `matching`, which a lookup keyed by the first path segment could
     * not express. ⚠️ That pair cannot be checked here: `MATCHING_ACTIVE` is compiled into the
     * bundle (`process.env.MATCHING_ACTIVE` in config/index.js), and no value is set for the
     * UNIT-TEST run, so those routes are not registered in this file at all. Nothing to do
     * with the servers -- ki-playground carries the flag on. The pair is held in
     * routes.test.js, which loads the table with the flag mocked on.
     */
    it('carries the panel the route named', async () => {
      await router.push('/overview')
      await nextTick()
      expect(wrapper.findComponent({ name: 'RightSide' }).props('panel')).toBe('transactions')

      await router.push('/contributions/contribute')
      await nextTick()
      expect(wrapper.findComponent({ name: 'RightSide' }).props('panel')).toBe('contributions')
    })

    /**
     * The phone carries two of the three panels. On the overview it used to render the column
     * and then nothing inside it -- an empty block's worth of air above the page, for a list
     * that hides itself below 992px anyway. One condition per column now, not one for both.
     */
    it('gives the phone a column only where the phone has a panel', async () => {
      await router.push('/overview')
      await nextTick()
      expect(wrapper.findAllComponents({ name: 'RightSide' })).toHaveLength(1)

      await router.push('/contributions/contribute')
      await nextTick()
      expect(wrapper.findAllComponents({ name: 'RightSide' })).toHaveLength(2)
    })

    it('keeps it on the overview, where the booking list belongs', async () => {
      await router.push('/overview')
      await nextTick()

      expect(wrapper.findComponent({ name: 'RightSide' }).exists()).toBe(true)
    })

    /**
     * ⛔ That the column is THERE, not merely that the route named a panel.
     *
     * In `<script setup>` the template compiler resolves a tag by camelising it against the
     * setup bindings, so a binding called `lastTransactions` wins over the imported
     * `LastTransactions` and the column renders a ref instead of a component -- silently, no
     * warning, no error. This layout lost a whole column to exactly that on 27.08.2026
     * (`rightSide` vs `RightSide`), and it happened a second time while the fix of
     * 30.08.2026 was being written: the new ref that feeds this column was first given the
     * column's own name. Nothing in this file failed. Measured in the compiler output, then
     * held here.
     *
     * ⚠️ With the REAL RightSide, because the default stub renders no slots -- and the column
     * lives in one, so a stubbed panel reports nothing either way.
     */
    it('renders the booking column itself, not only the panel name', async () => {
      await router.push('/overview')
      const withPanel = createWrapper({ RightSide: false })
      withPanel.vm.skeleton = false
      await nextTick()

      const rendered = withPanel.findComponent({ name: 'LastTransactions' }).exists()
      // Down before the assertion — see the note on the page-heading links above.
      withPanel.unmount()

      expect(rendered).toBe(true)
    })

    /**
     * ⛔ Since 27.08.2026 the same applies wherever the column has nothing to say -- and the
     * code pages are why it matters rather than merely tidies: they are held out to another
     * person, who was reading the member's last bookings beside the code. On /transactions
     * the column repeated the page it stands beside.
     */
    it.each(['/my-gradido-card', '/my-thank-you-card', '/scan', '/calculator'])(
      'drops it at %s as well',
      async (path) => {
        await router.push(path)
        await nextTick()

        expect(wrapper.findComponent({ name: 'RightSide' }).exists()).toBe(false)
      },
    )

    /**
     * The member's own codes and the scanner are bare on a phone only (`bareChrome: 'phone'`). On the desk
     * they had no navbar, no tools and no heading either, and looked like a page from
     * somewhere else (Bernd, 08.10.2026). So the three rows of chrome are hidden below lg
     * and back from lg on, and the menu does not print the logo a second time -- the
     * navbar that carries it is there.
     */
    describe('the chrome around the code pages and the scanner', () => {
      // BRow is not registered in this file, so a row renders as a `brow` element carrying
      // the classes it was given -- which is all these tests read.
      const rowOf = (selector) => wrapper.find(selector).element.closest('brow, .row')
      const headingRow = () => wrapper.find('.breadcrumb')
      const chromeRows = () => [
        rowOf('.main-navbar'),
        headingRow().element,
        wrapper.findComponent({ name: 'ContentHeader' }).element.closest('brow, .row'),
      ]

      it.each(['/my-gradido-card', '/my-thank-you-card', '/scan', '/calculator'])(
        'is gone on a phone and back on the desk at %s',
        async (path) => {
          await router.push(path)
          await nextTick()

          for (const row of chromeRows()) {
            expect(row.classList.contains('d-none')).toBe(true)
            expect(row.classList.contains('d-lg-flex')).toBe(true)
          }
          expect(wrapper.findComponent({ name: 'Sidebar' }).props('showLogo')).toBe(false)
        },
      )

      // The other half: a page that asked for the whole screen keeps it at every size.
      /**
       * The calculator prints no heading and stands in the heading's place: the layout marks
       * the content for it, and for nobody else -- a lifted scanner would run into the heading
       * it does print.
       */
      it("lifts the calculator into the heading's place, and only the calculator", async () => {
        await router.push('/calculator')
        await nextTick()
        expect(wrapper.find('.main-content').classes()).toContain('content-at-heading')

        for (const path of ['/scan', '/my-gradido-card', '/overview']) {
          await router.push(path)
          await nextTick()
          expect([
            path,
            wrapper.find('.main-content').classes().includes('content-at-heading'),
          ]).toEqual([path, false])
        }
      })

      /**
       * jsdom lays nothing out, so the lift itself is read off the source, comments stripped:
       * from the layout's switch-over on, and by a negative margin.
       */
      it('lifts on the desk only', () => {
        // The layout's global stylesheet, since the layout is a .tsx file.
        const source = readFileSync(
          join(dirname(fileURLToPath(import.meta.url)), 'DashboardLayout.css'),
          'utf8',
        )
        const style = source.replace(/\/\*[\s\S]*?\*\//g, '')
        const rules = [...style.matchAll(/\.main-content\.content-at-heading\s*\{([^}]*)\}/g)]
        expect(rules).toHaveLength(1)
        expect(rules[0][1]).toMatch(/margin-top:\s*-\d+px/)
        const desk = style.match(
          /@media\s*\(width >= 1025px\)\s*\{\s*\.main-page \.main-content\.content-at-heading/,
        )
        expect(desk).not.toBeNull()
      })

      it('leaves an ordinary page alone', async () => {
        await router.push('/overview')
        await nextTick()

        expect(rowOf('.main-navbar').classList.contains('d-none')).toBe(false)
        expect(wrapper.findComponent({ name: 'Sidebar' }).props('showLogo')).toBe(false)
      })
    })

    /**
     * EM-014: inside the 24 hours the address reminder is a strip at the top of the page. It
     * hangs where the page begins -- the first thing in `.main-content`, outside the fade --, so
     * it takes the page's own distance and the calculator's lift with it, and it goes where the
     * chrome goes. Whether it shows is its own question (EmailConfirmationStrip.spec.js).
     */
    describe('the strip about the address', () => {
      const strip = () => wrapper.find('email-confirmation-strip-stub')

      // In place of the wrapper the surrounding beforeEach mounted, not beside it: one layout
      // at a time, for the reason the note at the top of this block gives.
      beforeEach(async () => {
        wrapper.unmount()
        wrapper = createWrapper({ EmailConfirmationStrip: true })
        wrapper.vm.skeleton = false
        await nextTick()
      })

      it('is the first thing where the page begins, outside the fade', () => {
        const content = wrapper.find('.main-content').element
        expect(strip().exists()).toBe(true)
        expect(content.firstElementChild).toBe(strip().element)
        expect(strip().element.closest('transition-fade')).toBeNull()
        expect(strip().element.nextElementSibling.tagName.toLowerCase()).toBe('transition-fade')
      })

      // The map (`bareChrome: true`, every size) is left out: its route exists only with
      // MATCHING_ACTIVE, and in this file `/matching/karte` lands on the not-found record
      // (measured: `meta` is empty there). The binding is the same `chromeHidden` as the rows
      // above.
      it.each([
        ['/overview', []],
        ['/calculator', ['d-none', 'd-lg-flex']],
        ['/scan', ['d-none', 'd-lg-flex']],
      ])('at %s it carries the classes of the chrome: %j', async (path, expected) => {
        await router.push(path)
        await nextTick()
        const classes = [...strip().element.classList].filter((name) => name.startsWith('d-'))
        expect(classes).toEqual(expected)
      })

      // The lift stays on the page's block, and the strip is inside it: on the desk the
      // calculator's place in the heading's row goes to the strip, and nothing overlaps it.
      it('stands inside the block the calculator lifts', async () => {
        await router.push('/calculator')
        await nextTick()
        expect(strip().element.closest('.main-content.content-at-heading')).not.toBeNull()
      })
    })

    /**
     * KF-009. The column now has two positions on three routes, and which one it starts on
     * is the route's own answer -- the overview opens on bookings because that is the page
     * one opens to see where one stands; the send form and the booking list open on
     * contacts, because beside them the bookings would be the page repeated.
     */
    describe('the switch over the column (KF-009)', () => {
      const KEY = (path) => `right-side:member-1:${path}`

      afterEach(() => {
        window.localStorage.clear()
      })

      it.each([
        ['/overview', 'transactions'],
        ['/transactions', 'contacts'],
        ['/send', 'contacts'],
      ])('starts %s on the position that route named', async (path, panel) => {
        await router.push(path)
        await nextTick()

        expect(wrapper.findComponent({ name: 'RightSide' }).props('panel')).toBe(panel)
      })

      /**
       * ⛔ That the panel is THERE, not merely that the route named it -- the same guard the
       * booking column carries two tests above, and for the same reason: a setup binding
       * named like a tag hides the component silently, and this file has lost a column to
       * that twice. Measured in the compiler output as well; held here.
       *
       * ⚠️ With the REAL RightSide, because a default stub renders no slots and the panel
       * lives in one.
       */
      it('renders the contacts panel itself, not only its name', async () => {
        await router.push('/transactions')
        const withPanel = createWrapper({ RightSide: false, ContactsPanel: true })
        withPanel.vm.skeleton = false
        await nextTick()

        const rendered = withPanel.findComponent({ name: 'ContactsPanel' }).exists()
        withPanel.unmount()

        expect(rendered).toBe(true)
      })

      it('renders the switch itself over a column that has two positions', async () => {
        await router.push('/overview')
        const withPanel = createWrapper({ RightSide: false, ContactsPanel: true })
        withPanel.vm.skeleton = false
        await nextTick()

        const rendered = withPanel.findComponent({ name: 'PanelSwitch' }).exists()
        withPanel.unmount()

        expect(rendered).toBe(true)
      })

      // The contributions column has nothing to switch, so it gets no switch.
      it('gives no switch to a column with one position', async () => {
        await router.push('/contributions/contribute')
        const withPanel = createWrapper({ RightSide: false })
        withPanel.vm.skeleton = false
        await nextTick()

        const rendered = withPanel.findComponent({ name: 'PanelSwitch' }).exists()
        withPanel.unmount()

        expect(rendered).toBe(false)
      })

      it('lets a remembered choice beat the route default', async () => {
        window.localStorage.setItem(KEY('/overview'), 'contacts')
        await router.push('/overview')
        const remembered = createWrapper({}, 'member-1')
        remembered.vm.skeleton = false
        await nextTick()

        const panel = remembered.findComponent({ name: 'RightSide' }).props('panel')
        remembered.unmount()

        expect(panel).toBe('contacts')
      })

      /**
       * ⛔ One answer per route, not one for the column. Somebody who wants bookings beside
       * the overview and contacts beside the send form is expressing two wishes.
       */
      it('remembers each route on its own', async () => {
        // Both flipped AWAY from their own default, in opposite directions -- so a single
        // shared key could not produce this pair of answers.
        window.localStorage.setItem(KEY('/transactions'), 'bookings')
        window.localStorage.setItem(KEY('/overview'), 'contacts')
        await router.push('/transactions')
        const remembered = createWrapper({}, 'member-1')
        remembered.vm.skeleton = false
        await nextTick()
        const onTransactions = remembered.findComponent({ name: 'RightSide' }).props('panel')

        await router.push('/overview')
        await nextTick()
        const onOverview = remembered.findComponent({ name: 'RightSide' }).props('panel')
        remembered.unmount()

        expect(onTransactions).toBe('transactions')
        expect(onOverview).toBe('contacts')
      })

      /**
       * ⛔ Nothing is remembered without a member. The id is null before the login answer
       * arrives and again after signing out, and one shared key would hand the next person
       * on a shared device the previous one's column.
       */
      it('remembers nothing while nobody is named', async () => {
        window.localStorage.setItem(KEY('/overview'), 'contacts')
        await router.push('/overview')
        await nextTick()

        expect(wrapper.findComponent({ name: 'RightSide' }).props('panel')).toBe('transactions')
        expect(window.localStorage.getItem('right-side:null:/overview')).toBeNull()
      })

      /**
       * ⛔ The WIRING, which nothing else here covers: the switch emitting and the layout
       * acting on it are two halves, each tested on its own, and a missing
       * `@update:model-value` would leave both green while the switch did nothing at all.
       * ⚠️ With the real PanelSwitch, because a stub emits nothing.
       */
      it('turns the column when the switch is used, and remembers it', async () => {
        await router.push('/overview')
        const withPanel = createWrapper({ RightSide: false, ContactsPanel: true }, 'member-1')
        withPanel.vm.skeleton = false
        await nextTick()
        expect(withPanel.findComponent({ name: 'RightSide' }).props('panel')).toBe('transactions')

        await withPanel.find('[data-test="panel-switch-contacts"]').trigger('click')
        await nextTick()

        const panel = withPanel.findComponent({ name: 'RightSide' }).props('panel')
        withPanel.unmount()

        expect(panel).toBe('contacts')
        expect(window.localStorage.getItem(KEY('/overview'))).toBe('contacts')
      })

      /**
       * ⛔ Two components, not one with a posture prop. The strip was the column minus its
       * column-only parts, and a state the column handles therefore had no counterpart
       * there: a member with contacts and no hearts got an empty box over the send form.
       * Each posture declares its own states now, so which one the layout hands to which
       * column is the thing worth holding.
       */
      it('gives the phone the strip and the desk the column', async () => {
        await router.push('/send')
        const withPanel = createWrapper(
          { RightSide: false, ContactsPanel: true, ContactsStrip: true },
          'member-1',
        )
        withPanel.vm.skeleton = false
        await nextTick()

        const strips = withPanel.findAllComponents({ name: 'ContactsStrip' }).length
        const columns = withPanel.findAllComponents({ name: 'ContactsPanel' }).length
        withPanel.unmount()

        expect({ strips, columns }).toEqual({ strips: 1, columns: 1 })
      })

      /**
       * ⛔ A column is MOUNTED only where it can be seen. Both were mounted at every width
       * with one hidden by CSS -- tolerable while the hidden twin only rendered, and not
       * once it asks the server: a phone paid a contactList request and a portrait fetch
       * for a subtree behind `display:none`.
       *
       * ⚠️ jsdom has no `matchMedia`, so the composable answers `unknown` and both columns
       * mount, exactly as before -- which is what every other test in this file assumes.
       * Here the query is stubbed so the real answer can be measured.
       */
      it.each([
        ['desktop', true, { strips: 0, columns: 1 }],
        ['a phone', false, { strips: 1, columns: 0 }],
      ])('mounts one column on %s, not both', async (unused, matches, expected) => {
        vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: vi.fn() }))
        forgetViewport()
        await router.push('/send')
        const withPanel = createWrapper(
          { RightSide: false, ContactsPanel: true, ContactsStrip: true },
          'member-1',
        )
        withPanel.vm.skeleton = false
        await nextTick()

        const counted = {
          strips: withPanel.findAllComponents({ name: 'ContactsStrip' }).length,
          columns: withPanel.findAllComponents({ name: 'ContactsPanel' }).length,
        }
        withPanel.unmount()
        vi.unstubAllGlobals()
        forgetViewport()

        expect(counted).toEqual(expected)
      })

      /**
       * ⛔ The phone keeps its strip whatever the switch says. The switch is rendered only
       * in the desktop column, so a member who set /send to bookings on a wide window and
       * then narrowed it lost the strip with no control anywhere to bring it back.
       */
      it('keeps the phone strip when the switch stands on bookings', async () => {
        window.localStorage.setItem(KEY('/send/:communityIdentifier?/:userIdentifier?'), 'bookings')
        vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
        forgetViewport()
        await router.push('/send')
        const onPhone = createWrapper(
          { RightSide: false, ContactsPanel: true, ContactsStrip: true },
          'member-1',
        )
        onPhone.vm.skeleton = false
        await nextTick()

        const strips = onPhone.findAllComponents({ name: 'ContactsStrip' }).length
        onPhone.unmount()
        vi.unstubAllGlobals()
        forgetViewport()

        expect(strips).toBe(1)
      })

      /**
       * BAU-11: the phone carries the strip over the send form and nowhere else. Two columns
       * mean the mobile one is mounted as well -- it is hidden by CSS, not by `v-if`.
       */
      it.each([
        ['/send', 2],
        ['/transactions', 1],
        ['/overview', 1],
      ])('gives the phone a column at %s only where it has one', async (path, columns) => {
        await router.push(path)
        await nextTick()

        expect(wrapper.findAllComponents({ name: 'RightSide' })).toHaveLength(columns)
      })
    })

    it('leaves the drawer on the main menu, even inside the settings', async () => {
      await router.push('/settings/appearance')
      await nextTick()

      expect(wrapper.findComponent({ name: 'MobileSidebar' }).exists()).toBe(true)
    })
  })

  /**
   * The phone's menu, open or shut, is kept here: the drawer follows it and the opener in the
   * navbar says it -- one value for both, so the opener cannot say "expanded" over a menu that
   * was shut by the dark area beside it or by one of its entries.
   */
  describe('the phone menu', () => {
    const navbar = () => wrapper.findComponent({ name: 'Navbar' })
    const drawer = () => wrapper.findComponent({ name: 'MobileSidebar' })

    // The navbar stands once the skeleton has gone (1.5 s).
    beforeEach(async () => {
      vi.advanceTimersByTime(1500)
      await nextTick()
    })

    it('starts shut, and tells the opener and the drawer the same', () => {
      expect(navbar().props('menuOpen')).toBe(false)
      expect(drawer().props('open')).toBe(false)
    })

    it('opens from the opener, shuts from the drawer, and the opener hears it', async () => {
      await navbar().vm.$emit('toggle-menu')
      expect(drawer().props('open')).toBe(true)
      expect(navbar().props('menuOpen')).toBe(true)

      await drawer().vm.$emit('update:open', false)
      expect(navbar().props('menuOpen')).toBe(false)
      expect(drawer().props('open')).toBe(false)
    })

    it('shuts from the opener too', async () => {
      await navbar().vm.$emit('toggle-menu')
      await navbar().vm.$emit('toggle-menu')
      expect(drawer().props('open')).toBe(false)
      expect(navbar().props('menuOpen')).toBe(false)
    })
  })

  /**
   * The balance in the header is fetched once, when this layout mounts — and the layout
   * outlives every route change. Until this watch existed, only a page that said so kept it
   * current (`Send` after a transfer, `Transactions` on paging), so a payment made anywhere
   * else left the old number standing everywhere the member went next. A thank you card
   * payment is exactly that: its own page, at somebody else's till, saying nothing here.
   */
  describe('the balance in the header', () => {
    it('asks again when the member opens the overview', async () => {
      await router.push('/transactions')
      mockRefetchFn.mockClear()

      await router.push('/overview')
      await nextTick()

      expect(mockRefetchFn).toHaveBeenCalledTimes(1)
    })

    it('asks again when the member opens the transactions', async () => {
      await router.push('/overview')
      mockRefetchFn.mockClear()

      await router.push('/transactions')
      await nextTick()

      expect(mockRefetchFn).toHaveBeenCalledTimes(1)
    })

    /**
     * ⛔ The fourth copy of "which page is this?" in this file family, and it carried the
     * same blind spot as the other three: `/overview/` is not `/overview` to `includes`, and
     * a router really hands that path over. Header and column read it correctly since the
     * section fix; this line would have left the balance beside them at whatever it was when
     * the layout mounted.
     */
    it.each(['/overview/', '/transactions/'])('asks again at %s as well', async (path) => {
      await router.push('/send')
      mockRefetchFn.mockClear()

      await router.push(path)
      await nextTick()

      expect(mockRefetchFn).toHaveBeenCalledTimes(1)
    })

    it('still asks nowhere else', async () => {
      await router.push('/overview')
      mockRefetchFn.mockClear()

      await router.push('/calculator')
      await nextTick()

      expect(mockRefetchFn).not.toHaveBeenCalled()
    })

    /**
     * The same question again -- no variables, so the refetch repeats the ones the query
     * was mounted with. This query has exactly one shape now: the balance and the newest
     * bookings in the column's size. The list a member pages through is the transactions
     * page's own query and has nothing to say here, so there is no page to reset.
     */
    it('asks the same question again, whatever section it is going to', async () => {
      await router.push('/settings')
      mockRefetchFn.mockClear()

      await router.push('/transactions')
      await nextTick()

      expect(mockRefetchFn).toHaveBeenCalledWith()
    })

    // The counterpart, and the one that keeps this from becoming "refetch on every click":
    // it is the two pages that show a balance, not the whole wallet.
    it('leaves other pages alone', async () => {
      await router.push('/overview')
      mockRefetchFn.mockClear()

      await router.push('/settings')
      await nextTick()

      expect(mockRefetchFn).not.toHaveBeenCalled()
    })
  })

  /**
   * One query, one reader. Until 04.09.2026 this layout's query also served the list the
   * transactions page pages through, and the two readers wanted different things from it:
   * a page turned on the list reached the column beside the overview, and a filter would
   * have reached the balance. The page fetches its own list now (Transactions.vue) -- so
   * these guard what the layout no longer does, which is the decoupling itself.
   */
  describe('the layout and the booking list', () => {
    const NEWEST = { currentPage: 1, pageSize: LAST_TRANSACTIONS_PAGE_SIZE, order: 'DESC' }
    const listOf = (rows) => ({
      data: {
        transactionList: {
          balance: { balanceGDT: '0', count: 40, linkCount: 0, balance: '0' },
          transactions: rows,
        },
      },
    })

    it("asks in the column's size, and asks the same on the transactions", async () => {
      const asked = useQuery.mock.calls.find(([query]) => query === transactionsUserCountQuery)
      expect(asked[1]).toEqual(NEWEST)

      await router.push('/transactions')
      useQuery.mockClear()
      const onTransactions = createWrapper()
      const askedThere = useQuery.mock.calls.find(([query]) => query === transactionsUserCountQuery)
      // Down before the assertion -- a second layout that outlives a failing test keeps
      // listening and counts the other tests' route changes a second time.
      onTransactions.unmount()

      expect(askedThere[1]).toEqual(NEWEST)
    })

    it('gives the column whatever the answer brings, and calls it the newest', async () => {
      onResultHandler(listOf(['newest']))
      await nextTick()
      expect(wrapper.vm.newestTransactions).toEqual(['newest'])
    })

    /**
     * ⛔ The decoupling, measured at the seam. The page inside the router-view gets the
     * balance and nothing of the list -- no rows, no page number, no counts. Handing any
     * of them down again is how the two readers get tied back together.
     */
    it('hands the page inside the router-view the balance and nothing of the list', async () => {
      wrapper.vm.skeleton = false
      await router.push('/transactions')
      onResultHandler(listOf(['a', 'b']))
      await nextTick()

      const attrs = wrapper.find('router-view-stub').attributes()
      expect(attrs).toHaveProperty('balance')
      expect(attrs).not.toHaveProperty('transactions')
      expect(attrs).not.toHaveProperty('list-page')
      expect(attrs).not.toHaveProperty('transaction-count')
      expect(attrs).not.toHaveProperty('pending')
    })

    /**
     * `updateTransactions({})` is what `Send` calls after a transfer, and what the
     * transactions page sends up after a link was withdrawn: the numbers up here moved.
     * No page in it any more -- there is nothing here a page number could apply to.
     */
    it('asks the same question again when a page reports a change', async () => {
      mockRefetchFn.mockClear()

      await wrapper.vm.updateTransactions({})
      await nextTick()

      expect(mockRefetchFn).toHaveBeenCalledTimes(1)
      expect(mockRefetchFn).toHaveBeenCalledWith()
    })
  })

  it('renders DIV .main-page', () => {
    expect(wrapper.find('div.main-page').exists()).toBe(true)
  })

  /**
   * ⛔ The air between the balance cards and the page (Bernd, 21.09.2026). The desk always
   * had it through `mt-lg-3`. On a phone the two cards stand one above the other, the second
   * brings 16px above itself and none below, and a page whose first box has no margin of its
   * own ran straight into it. So on every width under the cards -- and nowhere else, where
   * the phone keeps the page close under its heading.
   */
  /**
   * The switch of new support requests (K5) is the community's: the beat brings it to
   * useSupportTicketsMenu, and the layout keeps it in the store, so the menu stands right at the
   * next start, before the first answer. "Not known" -- no answer yet, or the beat stopped --
   * takes nothing from the store.
   */
  describe('the switch of new support requests', () => {
    afterEach(() => {
      forgetSupportTicketsMenu()
    })

    it('keeps in the store what the beat says, each time it changes', async () => {
      setSupportTicketsMenu({ active: false, inProgress: 0, unfinished: 0 })
      await nextTick()
      expect(useWalletStore(store).supportTicketsActive).toBe(false)

      setSupportTicketsMenu({ active: true, inProgress: 0, unfinished: 0 })
      await nextTick()
      expect(useWalletStore(store).supportTicketsActive).toBe(true)
    })

    it('takes nothing from the store when the beat forgets', async () => {
      setSupportTicketsMenu({ active: false, inProgress: 1, unfinished: 1 })
      await nextTick()
      forgetSupportTicketsMenu()
      await nextTick()
      expect(useWalletStore(store).supportTicketsActive).toBe(false)
    })
  })

  describe('the space between the balance cards and the page', () => {
    const gapOn = async (path) => {
      wrapper.vm.skeleton = false
      await router.push(path)
      await nextTick()
      return wrapper.find('.main-content').classes()
    }

    it.each(['/overview', '/send', '/transactions', '/gdt'])(
      'is there on every width under the cards of %s',
      async (path) => {
        const classes = await gapOn(path)
        expect(classes).toContain('mt-3')
        expect(classes).not.toContain('mt-0')
      },
    )

    // '/information' leads to the third tab of "Support" while the switch is not known (K5)
    it.each([
      '/contacts',
      '/settings',
      '/information',
      '/support/write',
      '/contributions/contribute',
    ])('is left to the desk on %s, which shows no cards', async (path) => {
      const classes = await gapOn(path)
      expect(classes).toContain('mt-0')
      expect(classes).toContain('mt-lg-3')
    })

    /**
     * The layout names the sections in a list, and the cards live in the slots of
     * `<content-header>` in its own template. A slot that gets cards without the list learning
     * of it would be the missing gap all over again, so the two are held against each other.
     */
    it('names exactly the sections whose header slot shows something', () => {
      const source = readFileSync(join(here, 'DashboardLayout.tsx'), 'utf8')
      // Comments out first: a slot written into a note is not a slot.
      const template = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      // The slots are the entries of `v-slots` now, each `name: () => …`; an empty one gives null.
      const header = template.match(/<ContentHeader[\s\S]*?\n\s*\}\}\n\s*\/>/)[0]
      const filled = [...header.matchAll(/^\s*(\w+): \(\) => (\S+)/gm)]
        .filter(([, , body]) => body !== 'null,')
        .map(([, name]) => name)
      const listed = source
        .match(/const BALANCE_SECTIONS = \[([^\]]*)\]/)[1]
        .match(/'([^']+)'/g)
        .map((quoted) => quoted.slice(1, -1))

      expect(filled.length).toBeGreaterThan(0)
      expect([...listed].sort()).toEqual([...filled].sort())
    })
  })

  describe('at first', () => {
    it('renders a component Skeleton', () => {
      expect(wrapper.findComponent({ name: 'SkeletonOverview' }).exists()).toBe(true)
    })
  })

  // The pictures beside the bookings. This layout is the only place the list arrives, and
  // both places that draw a face read from what is fetched here, so the whole page costs
  // one request -- or none at all, which is the common case on a second visit.
  describe("other members' pictures", () => {
    const listWith = (linkedUsers) => ({
      data: {
        transactionList: {
          balance: { balanceGDT: '0', count: 0, linkCount: 0, balance: '0' },
          transactions: linkedUsers.map((linkedUser, index) => ({ id: index, linkedUser })),
        },
      },
    })
    const ANNA = {
      gradidoID: 'aaaa-anna',
      communityUuid: 'cccc-community',
      avatarUpdatedAt: '2026-08-17T10:00:00.000Z',
    }

    beforeEach(async () => {
      mockApolloQuery.mockClear()
      forgetAllMemberAvatars()
      await nextTick()
    })

    it('asks for the pictures it does not already hold', async () => {
      onResultHandler(listWith([ANNA]))
      await flushPromises()

      expect(mockApolloQuery).toHaveBeenCalledTimes(1)
      expect(mockApolloQuery.mock.calls[0][0].variables).toEqual({
        refs: [{ gradidoID: 'aaaa-anna', communityUuid: 'cccc-community' }],
      })
    })

    // The reason the date travels with every row in the first place: on the next visit
    // nothing has changed, so nothing is asked for.
    it('asks for nothing on a second list where nothing changed', async () => {
      mockApolloQuery.mockResolvedValueOnce({
        data: {
          memberAvatars: [{ ...ANNA, avatar: 'anna-picture' }],
        },
      })
      onResultHandler(listWith([ANNA]))
      await flushPromises()
      mockApolloQuery.mockClear()

      onResultHandler(listWith([ANNA]))
      await flushPromises()

      expect(mockApolloQuery).not.toHaveBeenCalled()
    })

    // ★ A member who switched their picture off arrives with no date at all. Their face has
    // to leave this device, and it must not depend on a request being made -- there is no
    // request to make for them.
    it('forgets a picture the list stops reporting a date for', async () => {
      mockApolloQuery.mockResolvedValueOnce({
        data: { memberAvatars: [{ ...ANNA, avatar: 'anna-picture' }] },
      })
      onResultHandler(listWith([ANNA]))
      await flushPromises()
      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBe('anna-picture')

      mockApolloQuery.mockClear()
      onResultHandler(listWith([{ ...ANNA, avatarUpdatedAt: null }]))
      await flushPromises()

      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBeNull()
      expect(mockApolloQuery).not.toHaveBeenCalled()
    })

    it('asks for nothing when no member has anything to show', async () => {
      onResultHandler(listWith([{ ...ANNA, avatarUpdatedAt: null }]))
      await flushPromises()
      expect(mockApolloQuery).not.toHaveBeenCalled()
    })

    /**
     * The request names members, not versions: a member who replaces their picture is asked
     * for under exactly the same variables as last time. A cached answer would hand back
     * the picture they just replaced, and the new one would never arrive.
     *
     * ⛔ `no-cache`, not `network-only`. Both skip the cache on the way IN, and only one of
     * them also refuses to WRITE. MemberAvatar carries no id and there are no type policies,
     * so nothing normalises the answer: every distinct ref list becomes its own ROOT_QUERY
     * entry holding a full copy of the base64, and nothing evicts it before logout --
     * measured at 2.1 MB of dead payload over eight pages, on top of the copy this wallet
     * already keeps on purpose and caps at 200.
     */
    it('always asks the server, and leaves no copy in the cache', async () => {
      onResultHandler(listWith([ANNA]))
      await flushPromises()
      expect(mockApolloQuery.mock.calls[0][0].fetchPolicy).toBe('no-cache')
    })

    // A second booking list arriving before the first answer would otherwise ask for
    // exactly the same faces again -- and on a slow connection a third one after that.
    it('does not ask again for what a request is already waiting on', async () => {
      mockApolloQuery.mockImplementationOnce(() => new Promise(() => {}))
      onResultHandler(listWith([ANNA]))
      await flushPromises()
      expect(mockApolloQuery).toHaveBeenCalledTimes(1)

      onResultHandler(listWith([ANNA]))
      await flushPromises()
      expect(mockApolloQuery).toHaveBeenCalledTimes(1)
    })

    // ★ A member can turn the page faster than an answer comes back. The older answer must
    // not land last and win -- least of all for somebody the newer list has just reported
    // as having nothing to show, whose face would return after being forgotten.
    it('drops an answer that a newer list has already overtaken', async () => {
      let answerTheFirstRequest
      mockApolloQuery.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerTheFirstRequest = () =>
              resolve({ data: { memberAvatars: [{ ...ANNA, avatar: 'anna-picture' }] } })
          }),
      )
      onResultHandler(listWith([ANNA]))
      await flushPromises()

      // The next list says she has nothing to show any more.
      onResultHandler(listWith([{ ...ANNA, avatarUpdatedAt: null }]))
      await flushPromises()

      // ...and only now does the first request come back with her picture.
      answerTheFirstRequest()
      await flushPromises()

      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBeNull()
    })

    /**
     * ★ ...and only for her. Throwing the WHOLE answer away because a newer list arrived
     * costs the member every portrait in it -- downloaded, paid for, and dropped -- and the
     * list then shows initials although the bytes had already come. Only the members the
     * newest list withdrew are actually dangerous, and the store is told exactly who those
     * are.
     */
    it('keeps the rest of an answer a newer list overtook', async () => {
      const BEN = {
        gradidoID: 'bbbb-ben',
        communityUuid: 'cccc-community',
        avatarUpdatedAt: '2026-08-17T10:00:00.000Z',
      }
      let answerTheFirstRequest
      mockApolloQuery.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerTheFirstRequest = () =>
              resolve({
                data: {
                  memberAvatars: [
                    { ...ANNA, avatar: 'anna-picture' },
                    { ...BEN, avatar: 'ben-picture' },
                  ],
                },
              })
          }),
      )
      onResultHandler(listWith([ANNA, BEN]))
      await flushPromises()

      onResultHandler(listWith([{ ...ANNA, avatarUpdatedAt: null }, BEN]))
      await flushPromises()

      answerTheFirstRequest()
      await flushPromises()

      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBeNull()
      expect(storedMemberAvatar(BEN, BEN.avatarUpdatedAt)).toBe('ben-picture')
    })

    /**
     * ⛔ The gap a counter inside this component could not close, because the component is
     * gone by then. The logout action wipes the picture store synchronously as its first
     * act, while Apollo's cancellation of the request in flight is two deferrals later -- a
     * microtask for clearStore, then a setTimeout for the cancel. An answer delivered in
     * between resolves normally, and writing it would hand the next member to sign in on
     * this browser the faces the previous one was allowed to see.
     */
    it('drops an answer that came back after the member logged out', async () => {
      let answerTheRequest
      mockApolloQuery.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerTheRequest = () =>
              resolve({ data: { memberAvatars: [{ ...ANNA, avatar: 'anna-picture' }] } })
          }),
      )
      onResultHandler(listWith([ANNA]))
      await flushPromises()

      // What store.js does, first thing in the logout action.
      forgetAllMemberAvatars()
      answerTheRequest()
      await flushPromises()

      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBeNull()
    })

    // Best effort: nobody loses their overview over a portrait. The fetch is started and
    // not awaited, so a rejection cannot break the page by itself -- what it CAN do is
    // escape as an unhandled rejection, which is why the listener below is the assertion
    // that actually measures the catch. Without it, this case passes either way.
    it('shows the page anyway when the pictures cannot be fetched', async () => {
      const escaped = []
      const catchEscaping = (event) => escaped.push(event.reason ?? event)
      window.addEventListener('unhandledrejection', catchEscaping)
      process.on('unhandledRejection', catchEscaping)
      try {
        mockApolloQuery.mockRejectedValueOnce(new Error('network'))
        onResultHandler(listWith([ANNA]))
        await flushPromises()
        await flushPromises()
      } finally {
        window.removeEventListener('unhandledrejection', catchEscaping)
        process.off('unhandledRejection', catchEscaping)
      }

      expect(escaped).toEqual([])
      expect(storedMemberAvatar(ANNA, ANNA.avatarUpdatedAt)).toBeNull()
      expect(wrapper.find('.main-page').exists()).toBe(true)
    })
  })

  describe('after a timeout', () => {
    beforeEach(async () => {
      vi.advanceTimersByTime(1500)
      loading.value = false
      await nextTick()
    })

    describe('update transactions', () => {
      beforeEach(async () => {
        onResultHandler({
          data: {
            transactionList: {
              balance: {
                balanceGDT: '100',
                count: 4,
                linkCount: 8,
                balance: '1450',
              },
              transactions: ['transaction1', 'transaction2', 'transaction3', 'transaction4'],
            },
          },
        })

        await wrapper.vm.updateTransactions({ currentPage: 2, pageSize: 5 })
        await nextTick() // Ensure all promises are resolved
      })

      it('load call to the API', () => {
        expect(useQuery).toHaveBeenCalled()
      })

      it('updates balance', () => {
        expect(wrapper.vm.balance).toBe(1450)
      })

      it('updates the newest transactions', () => {
        expect(wrapper.vm.newestTransactions).toEqual([
          'transaction1',
          'transaction2',
          'transaction3',
          'transaction4',
        ])
      })

      it('updates GDT balance', () => {
        expect(wrapper.vm.GdtBalance).toBe(100)
      })

      // null: the GDT server could not be asked -- no amount, where 0 would be one
      it('keeps a GDT balance the server could not ask for as none, not as 0', () => {
        onResultHandler({
          data: {
            transactionList: {
              balance: { balanceGDT: null, count: 4, linkCount: 8, balance: '1450' },
              transactions: [],
            },
          },
        })
        expect(wrapper.vm.GdtBalance).toBeNull()
      })
    })

    describe('update transactions returns error', () => {
      beforeEach(async () => {
        wrapper.vm.skeleton = false
        await wrapper
          .findComponent({ ref: 'router-view' })
          .vm.$emit('update-transactions', { currentPage: 2, pageSize: 5 })
        await nextTick()
      })

      it('toasts the error message', () => {
        onErrorHandler({ message: 'Ouch!' })
        expect(toastErrorSpy).toHaveBeenCalledWith('Ouch!')
      })
    })

    it('has a component Navbar', () => {
      expect(wrapper.findComponent({ name: 'Navbar' }).exists()).toBe(true)
    })

    it('has a navbar', () => {
      expect(wrapper.find('.main-navbar').exists()).toBe(true)
    })

    it('has a sidebar', () => {
      expect(wrapper.find('.main-sidebar').exists()).toBeTruthy()
    })

    /**
     * The desktop twin of the navbar's quick symbol: above the menu, level with the page
     * heading, small and unmarked. (Bernd, 20.08.2026)
     */
    it('offers the calculator above the menu', () => {
      expect(wrapper.find('[data-test="sidebar-calculator"]').exists()).toBe(true)
    })

    /**
     * The same four tools as on the phone, in the same two-by-two arrangement -- one thing
     * to learn instead of two. This column has room for four in a row at 1280px but not at
     * 992px, where it is about 165px wide and four 44px targets are 176.
     *
     * ⚠️ The two new ones look alike: both carry the same square, and only the arrow says
     * which way the Gradido move. So the pairing of destination and direction is what must
     * not slip -- reaching for the wrong one at a counter shows the opposite code. Seeing
     * the arrow means seeing INSIDE the link, which the default stub does not allow.
     */
    it('offers both of the member own codes, each with its own direction', async () => {
      const seeing = createWrapper({
        RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      })
      // A fresh layout starts on the skeleton, and the skeleton has no sidebar at all --
      // the surrounding beforeEach advanced the clock for the shared wrapper, not for this
      // one. Without this the finds come back empty, which reads like a missing link.
      vi.advanceTimersByTime(1500)
      await nextTick()

      const cases = [
        ['sidebar-my-thank-you-card', '/my-thank-you-card', 'out'],
        ['sidebar-my-gradido-card', '/my-gradido-card', 'in'],
      ]

      for (const [test, href, direction] of cases) {
        const quick = seeing.find(`[data-test="${test}"]`)
        expect(quick.exists()).toBe(true)
        expect(quick.attributes('href')).toBe(href)
        expect(quick.find(`[data-test="quick-code-arrow-${direction}"]`).exists()).toBe(true)
      }

      seeing.unmount()
    })

    /**
     * ⛔ WHERE they sit is the whole point, and nothing else here can see it. Inside the menu
     * column the four tools pushed the menu down by their own height, so it no longer stood
     * level with the account panel opposite -- which is how it had always been. They live in
     * the heading row now, in the space its `offset-lg="2"` was leaving empty anyway.
     *
     * A jsdom test cannot measure a pixel, but it can hold the two apart: the tools in the
     * heading row, the menu alone in its column. (Bernd, 21.08.2026)
     */
    /**
     * The tool whose page is open is lit like the menu's active entry (Bernd, 08.10.2026).
     * RouterLink is a stub in this file and jsdom lays nothing out, so the rules are read
     * off the source, comments stripped: the link of the open page by `aria-current` (the
     * router's class has a name of this wallet's own and matched nothing), a value for each
     * colour mode, and standing AFTER the hover rule so an open tool does not dim.
     */
    it('lights the tool whose page is open, in both colour modes', () => {
      // The layout's global stylesheet, since the layout is a .tsx file.
      const source = readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), 'DashboardLayout.css'),
        'utf8',
      )
      const style = source.replace(/\/\*[\s\S]*?\*\//g, '')
      const light = style.match(
        /\n\.main-page \.sidebar-quick-row > a\[aria-current='page'\],\s*\.main-page \.sidebar-quick-row > a\[aria-current='page'\]:hover\s*\{([^}]*)\}/,
      )
      const dark = style.match(
        /\n\.dark-mode \.main-page \.sidebar-quick-row > a\[aria-current='page'\],\s*\.dark-mode \.main-page \.sidebar-quick-row > a\[aria-current='page'\]:hover\s*\{([^}]*)\}/,
      )
      expect(light?.[1]).toMatch(/color:\s*rgb\(2 2 1\)/)
      expect(light?.[1]).toMatch(/opacity:\s*1/)
      expect(dark?.[1]).toMatch(/color:\s*#fff/)
      expect(light.index).toBeGreaterThan(style.indexOf('.main-page .sidebar-quick-row > a:hover'))
      expect(dark.index).toBeGreaterThan(light.index)
    })

    it('keeps the tools out of the menu column, so the menu stays level', () => {
      const row = wrapper.find('.breadcrumb .sidebar-quick-row')
      expect(row.exists()).toBe(true)

      // ⚠️ The COLUMN, not just "somewhere under the breadcrumb". Dropped into the ten-wide
      // column beside it the row would still be under `.breadcrumb` and would sit on top of
      // the page heading. It belongs in the two-wide one the offset used to leave empty --
      // the same width as the menu below it, which is what puts it in the same line.
      // (coderabbit, PR #3781)
      const column = row.element.parentElement
      expect(column.getAttribute('cols')).toBe('2')
      expect(column.getAttribute('class')).toContain('d-lg-block')

      const menuColumn = wrapper.find('.main-sidebar').element.parentElement
      expect(menuColumn.querySelector('.sidebar-quick-row')).toBe(null)
    })

    it('has a main content div', () => {
      expect(wrapper.find('div.main-content').exists()).toBeTruthy()
    })

    it('has a footer inside the main content', () => {
      expect(wrapper.find('div.main-page').find('footer.footer').exists()).toBeTruthy()
    })

    describe('navigation bar', () => {
      describe('logout', () => {
        beforeEach(async () => {
          mockMutateFn.mockResolvedValue({ logout: 'success' })
          await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
          await nextTick()
        })

        it('calls the API', () => {
          expect(mockMutateFn).toHaveBeenCalled()
        })

        it('signs out in the store', () => {
          expect(logoutSpy).toHaveBeenCalled()
        })

        it('redirects to login page', () => {
          expect(routerPushSpy).toHaveBeenCalledWith('/login')
        })
      })

      // "Angemeldet bleiben": the device's long-lived sign-in ends with the sign-out, at the
      // server as well (utils/liteToken.js)
      it("tells the server the device's long-lived sign-in that ends with it", async () => {
        useWalletStore(store).gradidoID = 'aaaa-anna'
        keepSignedIn('aaaa-anna', 'lite_anna')
        try {
          mockMutateFn.mockResolvedValue({ logout: 'success' })
          await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
          await nextTick()
          expect(mockMutateFn).toHaveBeenCalledWith({ liteToken: 'lite_anna' })
        } finally {
          window.localStorage.removeItem('gradido-lite-token')
        }
      })

      /**
       * The store is told whether the member signed out by their own word: only that takes what
       * they wrote in a conversation and did not send off this device (utils/chatDraft). A
       * session that ran out leaves it for them to come back to.
       */
      describe('whose word the sign-out is', () => {
        const told = () => logoutSpy.mock.calls.at(-1)[0]
        const clock = () => wrapper.findComponent({ name: 'SessionLogoutTimeout' })

        beforeEach(() => {
          mockMutateFn.mockResolvedValue({ logout: 'success' })
          useWalletStore(store).gradidoID = 'aaaa-anna'
        })

        it('is the member’s where they pressed "Abmelden" in a menu', async () => {
          await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
          await flushPromises()

          expect(told()).toEqual({ byOwnWord: true, member: 'aaaa-anna' })
        })

        it('is the member’s where they pressed "Abmelden" in the question before the session ends', async () => {
          await clock().vm.$emit('logout')
          await flushPromises()

          expect(told()).toEqual({ byOwnWord: true, member: 'aaaa-anna' })
        })

        it('is not the member’s where the session ran out', async () => {
          await clock().vm.$emit('logout', { ranOut: true })
          await flushPromises()

          expect(told()).toEqual({ byOwnWord: false, member: 'aaaa-anna' })
        })

        // The session's clock itself, not a stand-in for what it sends: its time runs out, and
        // the store hears of a sign-out that is not the member's word.
        it('is not the member’s where the session’s clock ran out by itself', async () => {
          useWalletStore(store).tokenTime = Math.floor(Date.now() / 1000) + 2

          await vi.advanceTimersByTimeAsync(4000)
          await flushPromises()

          expect(logoutSpy).toHaveBeenCalledTimes(1)
          expect(told()).toEqual({ byOwnWord: false, member: 'aaaa-anna' })
        })

        it('is told the same way where the server does not answer the sign-out', async () => {
          mockMutateFn.mockRejectedValue(new Error('error'))

          await clock().vm.$emit('logout', { ranOut: true })
          await flushPromises()
          expect(told()).toEqual({ byOwnWord: false, member: 'aaaa-anna' })

          await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
          await flushPromises()
          expect(told()).toEqual({ byOwnWord: true, member: 'aaaa-anna' })
        })

        // The server is asked before the store hears of the sign-out. While "Abmelden" is on its
        // way the session's clock may end the session and clear the store: whose word it was is
        // what the layout took with the press, not what the store says when the answer is here.
        it.each([
          ['the server answers', (answer) => answer.resolve({ logout: 'success' })],
          ['the server does not answer', (answer) => answer.reject(new Error('error'))],
        ])(
          'names who pressed "Abmelden", though the store was cleared before %s',
          async (_, settle) => {
            const answer = {}
            mockMutateFn.mockReturnValue(
              new Promise((resolve, reject) => Object.assign(answer, { resolve, reject })),
            )

            await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
            expect(logoutSpy).not.toHaveBeenCalled()
            useWalletStore(store).gradidoID = null
            settle(answer)
            await flushPromises()

            expect(told()).toEqual({ byOwnWord: true, member: 'aaaa-anna' })
          },
        )
      })

      describe('logout fails', () => {
        beforeEach(async () => {
          mockMutateFn.mockRejectedValue(new Error('error'))
          await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
          await nextTick()
        })

        it('signs out in the store', () => {
          expect(logoutSpy).toHaveBeenCalled()
        })

        it('redirects to login page', () => {
          expect(routerPushSpy).toHaveBeenCalledWith('/login')
        })

        describe('redirect to login already done', () => {
          beforeEach(async () => {
            await router.push('/login')
            vi.clearAllMocks()
          })

          it('does not call the redirect to login', async () => {
            const routerPushSpy = vi.spyOn(router, 'push')
            await wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('logout')
            await nextTick()
            expect(routerPushSpy).not.toHaveBeenCalled()
          })
        })
      })
    })

    /**
     * ⛔ Wiring, and wiring is what no spec on either side of it covers by itself. The
     * window's own spec mounts it directly with props it hands over; this layout's other
     * tests never look at it. Delete the four lines below in the template and every one of
     * the 2289 tests in this repo still passes — which is exactly the hole this block fills
     * (skill, Frage null-q).
     *
     * ⚠️ `FirstCreation` is deliberately NOT stubbed here. It reads `firstCreationStatus`
     * out of this file's shared `useQuery` spy, which answers with booking data, so the
     * window finds no `eligible` and never opens — the real component, and no modal in the
     * way of anything else.
     */
    describe('the first-creation window', () => {
      const withBalance = (amount) => ({
        data: {
          transactionList: {
            balance: { balanceGDT: '0', count: 1, linkCount: 0, balance: amount },
            transactions: [],
          },
        },
      })

      it('hangs beside the other two first-login windows', () => {
        expect(wrapper.findComponent(FirstCreation).exists()).toBe(true)
      })

      // KA-015: the invitation onto the map after an event link hangs here as well, for every
      // page of the wallet. Present, not its behaviour: that is EventMatchingHomeInvitation.spec.js.
      it('has the invitation onto the map beside them', () => {
        expect(wrapper.findComponent(EventMatchingHomeInvitation).exists()).toBe(true)
      })

      it('reads this layout´s balance rather than fetching one of its own', async () => {
        onResultHandler(withBalance('100'))
        await nextTick()
        expect(wrapper.findComponent(FirstCreation).props('balance')).toBe(100)
      })

      /**
       * ⛔ The stamp is how the window tells a balance fetched AFTER the booking from the one
       * it already held. Without it the window would print whatever number the layout
       * happened to be standing on — and for a member who already had a hundred, the stale
       * one and the fresh one are the same value, so the number alone cannot say.
       */
      it('stamps the balance every time the query answers', async () => {
        const before = wrapper.findComponent(FirstCreation).props('balanceStamp')
        onResultHandler(withBalance('100'))
        await nextTick()
        const after = wrapper.findComponent(FirstCreation).props('balanceStamp')
        expect(after).toBe(before + 1)

        onResultHandler(withBalance('100'))
        await nextTick()
        expect(wrapper.findComponent(FirstCreation).props('balanceStamp')).toBe(before + 2)
      })

      it('asks this layout for a fresh balance when the creation was booked', async () => {
        mockRefetchFn.mockClear()
        await wrapper.findComponent(FirstCreation).vm.$emit('update-transactions')
        await nextTick()
        expect(mockRefetchFn).toHaveBeenCalledTimes(1)
      })
    })

    describe.skip('set visible method', () => {
      beforeEach(async () => {
        await wrapper.findComponent({ name: 'NavbarNew' }).vm.$emit('set-visible', true)
      })

      it('sets visible to true', () => {
        expect(wrapper.vm.visible).toBe(true)
      })
    })

    describe.skip('admin method', () => {
      const windowLocationMock = vi.fn()
      beforeEach(() => {
        delete window.location
        window.location = { assign: windowLocationMock }
        wrapper.findComponent({ name: 'NavbarNew' }).vm.$emit('admin')
      })

      it('signs out in the store', () => {
        expect(logoutSpy).toHaveBeenCalled()
      })

      it('changes window location to admin interface', () => {
        expect(windowLocationMock).toHaveBeenCalledWith(
          'http://localhost/admin/authenticate?token=valid-token',
        )
      })
    })
  })

  /**
   * The menu entry "Admin" (the sidebar emits `admin`). It leaves for the admin interface in
   * this window and signs the wallet out -- except in the window the admin interface opened
   * for a look at the map (the pin behind a member's name there). In that window it is the way
   * BACK: the admin interface is still there behind it, signed in and where the moderator left
   * it, so the window closes. Going there in this window made it a second admin interface,
   * and one that carried the map's name -- the next pin pressed in it replaced it by the
   * wallet (Bernd, 13.10.2026). What decides is utils/adminMapWindow, with its own tests.
   */
  describe('"Admin" in the menu', () => {
    const adminAuthUrl = CONFIG.ADMIN_AUTH_URL
    let closeSpy

    const adminBehind = (pathname = '/admin/user') => ({
      closed: false,
      location: { origin: window.location.origin, pathname },
    })
    // the entry waits for the session of the hour (hourOrPassword): a step of its own
    const pressAdmin = async () => {
      wrapper.findComponent({ name: 'Sidebar' }).vm.$emit('admin')
      await nextTick()
    }

    beforeEach(async () => {
      // A fresh layout starts on the skeleton, and the skeleton has no menu.
      vi.advanceTimersByTime(1500)
      await nextTick()
      // the session of the hour runs: its token goes to the admin interface as it is
      useWalletStore(store).tokenTime = Math.floor(Date.now() / 1000) + 600
      closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined)
      // An address this test window can go to: jsdom moves within a page and nowhere else.
      CONFIG.ADMIN_AUTH_URL = `${window.location.origin}/admin/authenticate?token=`
    })

    afterEach(() => {
      closeSpy.mockRestore()
      CONFIG.ADMIN_AUTH_URL = adminAuthUrl
      window.name = ''
      window.opener = null
      window.location.hash = ''
      forgetWayBack()
    })

    // A moderator a pin, a bubble or an arrow of the admin interface sent here: the entry leads
    // to the page they came from, as the bar "Zurück zum Admin" does (utils/adminWayBack, with
    // its own tests), and not to the start of the admin interface (Bernd, 25.10.2026).
    it('leads to the page of the admin interface the moderator came from', async () => {
      useWalletStore(store).gradidoID = 'aaaa-anna'
      rememberWayBack('/creation-confirm', 'aaaa-anna')
      CONFIG.ADMIN_AUTH_URL = `${window.location.origin}${window.location.pathname}#admin-authenticate?token=`

      await pressAdmin()

      expect(closeSpy).not.toHaveBeenCalled()
      expect(window.location.hash).toBe('#admin-authenticate?token=&redirect=%2Fcreation-confirm')
      expect(wayBackFor('aaaa-anna')).toBeNull()
      expect(logoutSpy).not.toHaveBeenCalled()
    })

    it('closes the window the admin interface opened for the map, and signs nobody out', async () => {
      window.name = 'gradido-wallet-map'
      window.opener = adminBehind()

      await pressAdmin()

      expect(closeSpy).toHaveBeenCalledTimes(1)
      expect(logoutSpy).not.toHaveBeenCalled()
    })

    // "Angemeldet bleiben": after the hour the way back from the map window closes it all the
    // same -- no token goes anywhere, so no password is asked (coderabbit on #4354)
    it('closes the map window after the hour without asking for the password', async () => {
      useWalletStore(store).gradidoID = 'aaaa-anna'
      useWalletStore(store).tokenTime = 1
      keepSignedIn('aaaa-anna', 'lite_anna')
      window.name = 'gradido-wallet-map'
      window.opener = adminBehind()
      try {
        await pressAdmin()
        await flushPromises()
        expect(passwordWindowOpen.value).toBe(false)
        expect(closeSpy).toHaveBeenCalledTimes(1)
      } finally {
        window.localStorage.removeItem('gradido-lite-token')
      }
    })

    // Where the admin interface is NOT there behind the window any more -- closed, or on the
    // wallet's sign-in page after its sign-in ran out -- is decided and tested in
    // utils/adminMapWindow. Here only: the entry asks, with this window and the address of the
    // admin interface.
    // The admin interface on this origin, as on every deployment: both apps keep the one
    // token (utils/authToken), so the address names none, and signing out here would sign the
    // admin interface out as well.
    it('leaves for the admin interface in any other window, and signs nobody out', async () => {
      CONFIG.ADMIN_AUTH_URL = `${window.location.origin}${window.location.pathname}#admin-authenticate?token=`

      await pressAdmin()

      expect(closeSpy).not.toHaveBeenCalled()
      expect(window.location.hash).toBe('#admin-authenticate?token=')
      expect(logoutSpy).not.toHaveBeenCalled()
    })

    // The admin interface on another origin, as in development: the token goes in the address,
    // and the wallet signs out, as it always did. (jsdom does not go there; it only says so.)
    it('signs out where the admin interface is on another origin', async () => {
      CONFIG.ADMIN_AUTH_URL = 'http://admin.elsewhere.example/authenticate?token='

      await pressAdmin()

      expect(logoutSpy).toHaveBeenCalledTimes(1)
    })
  })
})
