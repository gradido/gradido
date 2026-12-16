// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import flushPromises from 'flush-promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { walletStore } from '@test/walletStore'
import { passwordWindowOpen, settlePasswordWindow } from '@/composables/usePasswordConfirmation'
import CONFIG from '@/config'
import { useWalletStore } from '@/store/useWalletStore'
import { forgetWayBack, goBackToAdmin } from '@/utils/adminWayBack'
import { AdminWayBackBar } from './AdminWayBackBar'

// The component is TSX now and takes its words from useI18n, not from `$t`.
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key }),
}))

// ⚠️ The step back is caught here, not at window.location: under the vmThreads pool the global
// is jsdom's own window, whose location can be neither deleted nor replaced. What the step does
// is utils/adminWayBack.spec.js; here only that the bar takes it, with what.
vi.mock('@/utils/adminWayBack', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    goBackToAdmin: vi.fn(({ win } = {}) => {
      actual.forgetWayBack(win)
      return 'went'
    }),
  }
})

const ADMIN_PAGE = '/creation-confirm'
// the session of the hour runs: the token is handed on as it is
const HOUR = Math.floor(Date.now() / 1000) + 600

describe('AdminWayBackBar', () => {
  let router
  let pinia

  const mountBar = async (path) => {
    router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:any(.*)*', component: { template: '<div />' } }],
    })
    await router.push(path)
    await router.isReady()
    return mount(AdminWayBackBar, {
      global: {
        plugins: [router, pinia],
        mocks: { $t: (key) => key },
        // The specs resolve no icons.
        stubs: { IBiArrowLeft: true },
      },
    })
  }
  const bar = (wrapper) => wrapper.find('[data-test="admin-way-back"]')
  const moved = () => document.documentElement.classList.contains('has-admin-way-back')

  beforeEach(() => {
    vi.clearAllMocks()
    forgetWayBack()
    pinia = walletStore({
      token: 'valid-token',
      tokenTime: HOUR,
      gradidoID: 'g-anna',
      role: 'MODERATOR',
    })
  })

  afterEach(() => {
    forgetWayBack()
    document.documentElement.classList.remove('has-admin-way-back')
  })

  // The bar stands over every page; shown where nobody came from the admin interface it would
  // be a way into it for every member.
  it('shows nothing where the wallet was not opened from the admin interface', async () => {
    const wrapper = await mountBar('/overview')
    expect(bar(wrapper).exists()).toBe(false)
    expect(moved()).toBe(false)
  })

  it('appears on a page a pin of the admin interface opened, and moves the page down', async () => {
    const wrapper = await mountBar(
      `/matching/karte?with=g-bibi&admin=${encodeURIComponent(ADMIN_PAGE)}`,
    )
    expect(bar(wrapper).exists()).toBe(true)
    expect(bar(wrapper).element.tagName).toBe('BUTTON')
    expect(bar(wrapper).attributes('type')).toBe('button')
    expect(bar(wrapper).text()).toContain('adminWayBack')
    expect(moved()).toBe(true)
  })

  // The conversation drops `with`, `community` and all from its address once its window is
  // open; the way back stays while the moderator is in the wallet.
  it('stays when the page drops the admin page from its address, and on the next page', async () => {
    const wrapper = await mountBar(`/contacts?with=g-bibi&admin=${encodeURIComponent(ADMIN_PAGE)}`)
    await router.replace('/contacts')
    await router.push('/transactions')
    await nextTick()
    expect(bar(wrapper).exists()).toBe(true)
  })

  it('is no way back for another member signed in later', async () => {
    const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent(ADMIN_PAGE)}`)
    useWalletStore(pinia).gradidoID = 'g-ben'
    await nextTick()
    expect(bar(wrapper).exists()).toBe(false)
    expect(moved()).toBe(false)
  })

  // A reload, or a step back to this address later, would offer the way back again -- to a
  // member signed in since as well (coderabbit, #4200). The rest of the address stays, the
  // anchor of the send form too.
  it('takes the admin page out of the address once it is kept, and leaves the rest', async () => {
    await mountBar(`/send/home/g-carla?art=email&admin=${encodeURIComponent(ADMIN_PAGE)}#send-form`)
    await flushPromises()
    const now = router.currentRoute.value
    expect(now.path).toBe('/send/home/g-carla')
    expect(now.query).toEqual({ art: 'email' })
    expect(now.hash).toBe('#send-form')
  })

  // The sign-in a visit from the admin interface brings can come after its first page: the page
  // stays in the address until there is a member to keep it for.
  it('keeps it in the address until a member is signed in, then takes it', async () => {
    pinia = walletStore({
      token: 'valid-token',
      tokenTime: HOUR,
      gradidoID: null,
      role: 'MODERATOR',
    })
    const wrapper = await mountBar(
      `/matching/karte?with=g-bibi&admin=${encodeURIComponent(ADMIN_PAGE)}`,
    )
    await flushPromises()
    expect(router.currentRoute.value.query.admin).toBe(ADMIN_PAGE)
    expect(bar(wrapper).exists()).toBe(false)

    useWalletStore(pinia).gradidoID = 'g-anna'
    await flushPromises()
    expect(bar(wrapper).exists()).toBe(true)
    expect(router.currentRoute.value.query).toEqual({ with: 'g-bibi' })
  })

  // Only a moderator came from the admin interface: a link with `?admin=` would lead anybody else
  // there, signed out and with their token in the address.
  it('shows nothing to a member without a role', async () => {
    pinia = walletStore({ token: 'valid-token', tokenTime: HOUR, gradidoID: 'g-anna', role: null })
    const wrapper = await mountBar(`/overview?admin=${encodeURIComponent(ADMIN_PAGE)}`)
    await flushPromises()
    expect(bar(wrapper).exists()).toBe(false)
    expect(moved()).toBe(false)
  })

  it('names no other site as the way back', async () => {
    const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent('//evil.example')}`)
    expect(bar(wrapper).exists()).toBe(false)
  })

  it('goes back to the page the moderator came from, and goes away', async () => {
    const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent(ADMIN_PAGE)}`)
    await bar(wrapper).trigger('click')

    expect(goBackToAdmin).toHaveBeenCalledTimes(1)
    expect(goBackToAdmin.mock.calls[0][0]).toMatchObject({ token: 'valid-token', back: ADMIN_PAGE })
    expect(bar(wrapper).exists()).toBe(false)
    expect(moved()).toBe(false)
  })

  // "Angemeldet bleiben": after the hour the admin interface gets no token without the password
  describe('after the hour', () => {
    beforeEach(() => {
      pinia = walletStore({
        token: 'run-out',
        tokenTime: 1,
        gradidoID: 'g-anna',
        role: 'MODERATOR',
      })
    })
    afterEach(() => {
      if (passwordWindowOpen.value) settlePasswordWindow(false)
    })

    it('asks for the password first, and goes back with the token of the new hour', async () => {
      const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent(ADMIN_PAGE)}`)
      await bar(wrapper).trigger('click')
      await flushPromises()
      expect(passwordWindowOpen.value).toBe(true)
      expect(goBackToAdmin).not.toHaveBeenCalled()

      useWalletStore(pinia).token = 'new-hour'
      settlePasswordWindow(true)
      await flushPromises()
      expect(goBackToAdmin.mock.calls[0][0]).toMatchObject({ token: 'new-hour', back: ADMIN_PAGE })
    })

    // in the admin's map window the way back only closes the window: no token goes anywhere
    it('asks nothing in the map window of the admin interface', async () => {
      const adminAuthUrl = CONFIG.ADMIN_AUTH_URL
      CONFIG.ADMIN_AUTH_URL = `${window.location.origin}/admin/authenticate?token=`
      window.name = 'gradido-wallet-map'
      window.opener = {
        closed: false,
        location: { origin: window.location.origin, pathname: '/admin/user' },
      }
      try {
        const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent(ADMIN_PAGE)}`)
        await bar(wrapper).trigger('click')
        await flushPromises()
        expect(passwordWindowOpen.value).toBe(false)
        expect(goBackToAdmin).toHaveBeenCalledTimes(1)
      } finally {
        CONFIG.ADMIN_AUTH_URL = adminAuthUrl
        window.name = ''
        window.opener = null
      }
    })

    it('stays where the member does not confirm', async () => {
      const wrapper = await mountBar(`/matching/karte?admin=${encodeURIComponent(ADMIN_PAGE)}`)
      await bar(wrapper).trigger('click')
      settlePasswordWindow(false)
      await flushPromises()
      expect(goBackToAdmin).not.toHaveBeenCalled()
      expect(bar(wrapper).exists()).toBe(true)
    })
  })
})
