// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { describe, it, expect, afterAll, vi } from 'vitest'
import { walletStore } from '@test/walletStore'

const mockConfig = { HUMHUB_ACTIVE: false }
vi.mock('@/config', () => ({
  default: new Proxy({}, { get: (_target, key) => mockConfig[key] }),
}))

let cardSettings = { value: { thankYouCardSettings: null } }
let cards = { value: { thankYouCards: [] } }
let firstCreation = { value: { firstCreationStatus: { functionTestsEnabled: false } } }
let loading = { value: false }
let failed = { value: null }
// ⚠️ Told apart by the query's OWN name, not by stringifying it: a parsed GraphQL document
// stringifies to "[object Object]", so both queries would have got the same answer -- and the
// two states that matter would have looked fine while reading the wrong one.
// what each query was asked with, by its name
const askedWith = {}
const answers = {
  thankYouCardSettings: () => cardSettings,
  thankYouCards: () => cards,
  firstCreationStatus: () => firstCreation,
}
vi.mock('@vue/apollo-composable', () => ({
  useQuery: (query, _variables, options) => {
    const name = query?.definitions?.[0]?.name?.value
    askedWith[name] = options
    const answer = answers[name]
    // ⛔ Loud rather than a shrug: a query nobody wrote an answer for used to fall through
    // to `cards`, which reads as an empty result and makes an entry that should be there
    // look rightly absent.
    if (!answer) {
      throw new Error(`no mocked answer for query ${name}`)
    }
    return { result: answer(), loading, error: failed }
  },
}))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))
// The list asks `useRoute()` for the path it marks; RouterLink is imported from the same module.
const route = { path: '/settings' }
vi.mock('vue-router', () => ({
  useRoute: () => route,
  RouterLink: { name: 'RouterLink', props: ['to'], template: '<a :to="to"><slot /></a>' },
}))
// The wallet store sets the language on the app's own i18n, which this spec does not build.
vi.mock('@/i18n', () => ({ default: { global: { locale: { value: 'en' } } } }))

const RouterLinkStub = { props: ['to'], template: '<a :to="to"><slot /></a>' }

const mountMenu = async ({
  avatar = true,
  newsletter = false,
  transfers = undefined,
  path = '/settings',
  role = null,
} = {}) => {
  vi.resetModules()
  route.path = path
  const { SettingsMenu } = await import('./SettingsMenu')
  return mount(SettingsMenu, {
    global: {
      plugins: [
        walletStore({
          avatarVisibleToMembers: avatar,
          newsletterState: newsletter,
          transfersInChat: transfers,
          role,
        }),
      ],
      stubs: { RouterLink: RouterLinkStub, SettingsMenuIcon: true },
      mocks: { $t: (key) => key },
    },
  })
}

const entries = (wrapper) =>
  wrapper.findAll('[data-test^="settings-menu-"]').map((e) => e.attributes('data-test'))

describe('the settings menu', () => {
  it('is one list for both screens, in this order', async () => {
    const wrapper = await mountMenu()

    expect(entries(wrapper)).toEqual([
      'settings-menu-account',
      'settings-menu-appearance',
      'settings-menu-gradido-card',
      'settings-menu-thank-you-card',
      'settings-menu-visibility',
      'settings-menu-notifications',
    ])
  })

  /**
   * ⛔ Not merely hidden: without HumHub the route is not registered either, so the page
   * cannot be reached by typing the address. Entry and route have to agree.
   */
  it('leaves out the circles while HumHub is switched off', async () => {
    const wrapper = await mountMenu()
    expect(wrapper.find('[data-test="settings-menu-communities"]').exists()).toBe(false)
  })

  it('shows the circles where HumHub is switched on', async () => {
    mockConfig.HUMHUB_ACTIVE = true
    const wrapper = await mountMenu()
    mockConfig.HUMHUB_ACTIVE = false

    expect(wrapper.find('[data-test="settings-menu-communities"]').exists()).toBe(true)
  })

  /**
   * ES-014. Two halves, and both are measured in both directions: a member is not shown it
   * even where the server offers it, and an admin is not shown it where the server does
   * not. A one-sided "does not appear" test would stay green if the entry disappeared for
   * everybody.
   */
  describe('the function-test area', () => {
    const setSwitch = (functionTestsEnabled) => {
      firstCreation = { value: { firstCreationStatus: { functionTestsEnabled } } }
    }

    it('is there for an admin where the server offers it', async () => {
      setSwitch(true)
      const wrapper = await mountMenu({ role: 'ADMIN' })

      expect(wrapper.find('[data-test="settings-menu-function-tests"]').exists()).toBe(true)
    })

    it('is not there for a member, however the server stands', async () => {
      setSwitch(true)
      const wrapper = await mountMenu({ role: null })

      expect(wrapper.find('[data-test="settings-menu-function-tests"]').exists()).toBe(false)
    })

    it('is not there for an admin where the server switched it off', async () => {
      setSwitch(false)
      const wrapper = await mountMenu({ role: 'ADMIN' })

      expect(wrapper.find('[data-test="settings-menu-function-tests"]').exists()).toBe(false)
    })

    // Nothing is known yet while the answer is on its way, and an entry that flickers in
    // and out is worse than one that arrives a moment late.
    it('waits for the answer rather than guessing', async () => {
      firstCreation = { value: null }
      const wrapper = await mountMenu({ role: 'ADMIN' })

      expect(wrapper.find('[data-test="settings-menu-function-tests"]').exists()).toBe(false)
    })

    // The tests below this block read other answers; leaving this one where the last case
    // put it would hand them a null nobody wrote for them.
    afterAll(() => setSwitch(false))
  })

  // /settings shows the account section on a wide screen, so its entry is the one to mark.
  it('marks the account entry on the bare /settings', async () => {
    const wrapper = await mountMenu({ path: '/settings' })

    expect(wrapper.find('[data-test="settings-menu-account"]').classes()).toContain('is-current')
  })

  it('marks the section one is actually in', async () => {
    const wrapper = await mountMenu({ path: '/settings/visibility' })

    expect(wrapper.find('[data-test="settings-menu-account"]').classes()).not.toContain(
      'is-current',
    )
    expect(wrapper.find('[data-test="settings-menu-visibility"]').classes()).toContain('is-current')
  })

  /**
   * The state beside the entry is what the list is for: one look, and one knows where the
   * thank you card stands without opening it. ⚠️ Blocked is its own word -- the function is
   * on, but the card in the wallet does not pay any more, and that is exactly what one comes
   * here to check.
   */
  describe('the state beside an entry', () => {
    const stateOf = (wrapper, name) => wrapper.find(`[data-test="settings-state-${name}"]`).text()

    // "Angemeldet bleiben": after the hour the card asks for the password, and this line is no
    // reason for the window (apolloProvider.js)
    it('asks for the state of the card without the password window', async () => {
      await mountMenu()
      expect(askedWith.thankYouCardSettings).toEqual({ context: { passwordWindow: false } })
      expect(askedWith.thankYouCards).toEqual({ context: { passwordWindow: false } })
    })

    it('says off while the thank you card was never set up', async () => {
      loading = { value: false }
      failed = { value: null }
      cardSettings = { value: { thankYouCardSettings: null } }
      const wrapper = await mountMenu()

      expect(stateOf(wrapper, 'thank-you-card')).toBe('settings.menu.state.off')
    })

    it('says on once it is set up', async () => {
      cardSettings = { value: { thankYouCardSettings: { maxPerDay: '100' } } }
      cards = { value: { thankYouCards: [{ id: 1, blockedAt: null }] } }
      const wrapper = await mountMenu()

      expect(stateOf(wrapper, 'thank-you-card')).toBe('settings.menu.state.on')
    })

    it('says blocked while every card is blocked', async () => {
      cardSettings = { value: { thankYouCardSettings: { maxPerDay: '100' } } }
      cards = { value: { thankYouCards: [{ id: 1, blockedAt: '2026-08-22' }] } }
      const wrapper = await mountMenu()

      expect(stateOf(wrapper, 'thank-you-card')).toBe('settings.menu.state.blocked')
    })

    // These come from the store, so they cost no request at all.
    it('reads the picture and the two message switches off the store', async () => {
      const wrapper = await mountMenu({ avatar: true, newsletter: false, transfers: false })

      expect(stateOf(wrapper, 'visibility')).toBe('settings.menu.state.on')
      expect(stateOf(wrapper, 'notifications')).toBe('settings.menu.state.off')
    })

    /**
     * "Nachrichten" holds two switches (#4007): the information mails and the transfers in the
     * chat, the latter on unless switched off. One word only where they agree (Bernd,
     * 30.09.2026) -- his screenshot showed "Aus" beside a switch that was on.
     */
    describe('beside "Nachrichten"', () => {
      it.each([
        ['both on', { newsletter: true, transfers: true }, 'settings.menu.state.on'],
        ['both on, transfers as never switched', { newsletter: true }, 'settings.menu.state.on'],
        ['both off', { newsletter: false, transfers: false }, 'settings.menu.state.off'],
      ])('says one word where the two agree: %s', async (what, state, word) => {
        const wrapper = await mountMenu(state)
        expect(stateOf(wrapper, 'notifications')).toBe(word)
      })

      it.each([
        ['the mails off, the transfers as never switched', { newsletter: false }],
        ['the mails off, the transfers on', { newsletter: false, transfers: true }],
        ['the mails on, the transfers off', { newsletter: true, transfers: false }],
      ])('says nothing where they differ: %s', async (what, state) => {
        const wrapper = await mountMenu(state)
        expect(wrapper.find('[data-test="settings-state-notifications"]').exists()).toBe(false)
        expect(wrapper.find('[data-test="settings-menu-notifications"]').exists()).toBe(true)
      })
    })

    /**
     * ⛔ Nothing at all while the answers are on their way. The first form said "off" in the
     * meantime -- and "off" beside a card that is switched ON is worse than an empty space:
     * a state that is briefly wrong is still read as a state, and the whole point of the line
     * is that one look is enough. (coderabbit, PR #3786.)
     */
    it('says nothing while it is still asking', async () => {
      loading = { value: true }
      cardSettings = { value: { thankYouCardSettings: { maxPerDay: '100' } } }
      const wrapper = await mountMenu()
      loading = { value: false }

      expect(wrapper.find('[data-test="settings-state-thank-you-card"]').exists()).toBe(false)
    })

    it('says nothing if the answer never arrives', async () => {
      failed = { value: new Error('no') }
      cardSettings = { value: { thankYouCardSettings: { maxPerDay: '100' } } }
      const wrapper = await mountMenu()
      failed = { value: null }

      expect(wrapper.find('[data-test="settings-state-thank-you-card"]').exists()).toBe(false)
    })

    // ⚠️ No state beside an entry that is a page of its own rather than one switch.
    it('says nothing beside the entries that have no single state', async () => {
      const wrapper = await mountMenu()

      for (const name of ['account', 'appearance', 'gradido-card']) {
        expect(wrapper.find(`[data-test="settings-state-${name}"]`).exists()).toBe(false)
      }
    })
  })

  /**
   * Label and state share a wrapper that wraps. As neighbours in the row itself, the label
   * could shrink below its longest word and ran into the state beside it -- in six languages
   * on a narrow desk. jsdom lays nothing out, so this holds the structure the style stands on.
   */
  describe('the wrapper around label and state', () => {
    const parts = (row) => [...row.element.children].map((child) => child.classList[0])

    it('stands between the icon and the chevron, in every row', async () => {
      loading = { value: false }
      failed = { value: null }
      cardSettings = { value: { thankYouCardSettings: null } }
      const rows = (await mountMenu()).findAll('.settings-menu-row')

      expect(rows.length).toBeGreaterThan(3)
      for (const row of rows) {
        expect(parts(row)).toEqual([
          'settings-menu-icon',
          'settings-menu-text',
          'settings-menu-chevron',
        ])
      }
    })

    it('holds the label and the state of a row, the label first', async () => {
      loading = { value: false }
      failed = { value: null }
      cardSettings = { value: { thankYouCardSettings: null } }
      const wrapper = await mountMenu()

      const state = wrapper.find('[data-test="settings-state-thank-you-card"]')
      const text = state.element.parentElement
      expect([...text.classList]).toEqual(['settings-menu-text'])
      expect([...text.children].map((child) => child.classList[0])).toEqual([
        'settings-menu-label',
        'settings-menu-state',
      ])
      expect(text.parentElement.getAttribute('data-test')).toBe('settings-menu-thank-you-card')
    })

    it('holds the label alone where a row has no state', async () => {
      loading = { value: true }
      cardSettings = { value: undefined }
      const wrapper = await mountMenu()

      const text = wrapper.find('[data-test="settings-menu-thank-you-card"] .settings-menu-text')
      expect([...text.element.children].map((child) => child.classList[0])).toEqual([
        'settings-menu-label',
      ])
    })
  })
})
