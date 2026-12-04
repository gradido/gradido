import { mount } from '@vue/test-utils'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { GdtAmount } from './GdtAmount'
import { updateUserInfos } from '@/graphql/mutations'
import { nextTick, ref, toRef } from 'vue'
import { BBadge, BCol, BRow } from 'bootstrap-vue-next'

// Mock the wallet store
const mockHideAmountGDT = ref(false)
const mockSetHideAmountGDT = vi.fn((value) => {
  mockHideAmountGDT.value = value
})
const mockStore = {
  get hideAmountGDT() {
    return mockHideAmountGDT.value
  },
  setHideAmountGDT: mockSetHideAmountGDT,
  // the session of the hour runs, unless a test says otherwise
  token: 'token',
  tokenTime: Math.floor(Date.now() / 1000) + 600,
}
vi.mock('@/store/useWalletStore', () => ({
  useWalletStore: () => mockStore,
}))

// Mock vue-i18n
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key) => key,
    n: (num) => num,
  }),
}))

// Mock apollo
const mockMutate = vi.fn()
vi.mock('@vue/apollo-composable', () => ({
  useMutation: () => ({
    mutate: mockMutate,
  }),
}))

// Mock toast
const mockToastError = vi.fn()
const mockToastSuccess = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: vi.fn(() => ({
    toastError: mockToastError,
    toastSuccess: mockToastSuccess,
  })),
}))

describe('GdtAmount', () => {
  let wrapper

  const createWrapper = (props = {}) => {
    return mount(GdtAmount, {
      props: {
        gdtBalance: 123.45,
        badgeShow: false,
        showStatus: false,
        ...props,
      },
      global: {
        mocks: {
          $t: (key) => key,
        },
        stubs: {
          IBiLayers: true,
          IBiEyeSlash: true,
          IBiEye: true,
        },
        components: {
          BBadge,
          BRow,
          BCol,
        },
      },
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockHideAmountGDT.value = false
    wrapper = createWrapper()
  })

  /**
   * ⛔ The control is an icon and nothing else, and the balance it switches is a plain
   * v-if pair outside any live region -- so without a name and a state it announced as a
   * bare "button" and its result was never announced at all. The success toast used to
   * cover that; removing the toast laid it bare rather than causing it.
   */
  /**
   * ⛔ Two quick clicks are what this switch invites, and they used to leave the server and
   * the device on different values: `!hideAmount.value` was read once for the request and
   * again for the commit, so both clicks sent "hide" and the two commits then ran in turn and
   * landed back on "visible". The balance stayed on screen and came back hidden at the next
   * login, with nothing saying so.
   *
   * ⚠️ What this does NOT promise is that two clicks return you to where you started. The
   * second one reads a state the first has not reached yet, so it repeats the same request
   * and lands on the same value. Consistent, and one round trip more than necessary --
   * serialising the clicks would be a separate change to the control, not to this read.
   */
  it('leaves the server and the device on the same value after two quick clicks', async () => {
    const landed = []
    mockMutate.mockImplementation((args) => {
      landed.push(args.hideAmountGDT)
      return Promise.resolve({ data: { updateUserInfos: { validValues: 1 } } })
    })

    const button = wrapper.find('[data-test="toggle-hide-amount-gdt"]')
    // Both before either answer arrives.
    const first = button.trigger('click')
    const second = button.trigger('click')
    await first
    await second
    await nextTick()

    expect(landed).toHaveLength(2)
    expect(mockHideAmountGDT.value).toBe(landed[landed.length - 1])
  })

  describe('the eye is a named toggle, not a bare button', () => {
    const toggle = () => wrapper.find('[data-test="toggle-hide-amount-gdt"]')

    it('carries a name that says what it does', () => {
      expect(toggle().attributes('aria-label')).toBe('settings.hide-amount')
    })

    it('carries the state, so the result is audible', async () => {
      expect(toggle().attributes('aria-pressed')).toBe('false')

      mockMutate.mockResolvedValue({ data: { updateUserInfos: { validValues: 1 } } })
      await toggle().trigger('click')
      await nextTick()

      expect(toggle().attributes('aria-pressed')).toBe('true')
    })
  })

  describe('the badge always has a surface', () => {
    // The card that is not the open one asked for the `light` variant, whose class this
    // stylesheet does not carry: white text with nothing behind it.
    it('is flat grey on the card that is not open', () => {
      const badge = createWrapper({ badgeShow: true, showStatus: false }).find('.badge')
      expect(badge.classes()).toContain('bg-gradido-muted')
      expect(badge.classes()).not.toContain('bg-gradido-gradient')
      expect(badge.classes().filter((c) => /^text-bg-.+/.test(c))).toEqual([])
    })

    it('carries the gradient on the open card', () => {
      const badge = createWrapper({ badgeShow: true, showStatus: true }).find('.badge')
      expect(badge.classes()).toContain('bg-gradido-gradient')
      expect(badge.classes()).not.toContain('bg-gradido-muted')
    })
  })

  it('says the GDT server could not be asked where the balance is none, and shows 0 as 0', () => {
    wrapper = createWrapper({ gdtBalance: null })
    expect(wrapper.text()).toContain('gdt.not-reachable')
    wrapper = createWrapper({ gdtBalance: 0 })
    expect(wrapper.text()).not.toContain('gdt.not-reachable')
    expect(wrapper.text()).toContain('GDT')
  })

  // "Angemeldet bleiben": after the hour the server gives no GDT (backend LITE_RIGHTS), which is
  // nothing to report: hidden as by the eye
  it('hides the balance after the hour instead of saying the GDT server could not be asked', () => {
    mockStore.tokenTime = 1
    try {
      wrapper = createWrapper({ gdtBalance: null })
      expect(wrapper.text()).toContain('asterisks')
      expect(wrapper.text()).not.toContain('gdt.not-reachable')
    } finally {
      mockStore.tokenTime = Math.floor(Date.now() / 1000) + 600
    }
  })

  // An amount asked for in the hour, still on screen when it ends: gone with it, not left to the
  // next redraw (coderabbit on gradido/gradido#4354)
  it('hides an amount shown in the hour once the hour ends', async () => {
    vi.useFakeTimers()
    try {
      mockStore.tokenTime = Math.floor(Date.now() / 1000) + 10
      wrapper = createWrapper({ gdtBalance: 123.45 })
      expect(wrapper.text()).toContain('123.45')
      vi.advanceTimersByTime(6000)
      await nextTick()
      expect(wrapper.text()).toContain('asterisks')
      expect(wrapper.text()).not.toContain('123.45')
    } finally {
      vi.useRealTimers()
      mockStore.tokenTime = Math.floor(Date.now() / 1000) + 600
    }
  })

  it('renders the component gdt-amount', () => {
    expect(wrapper.find('div.gdt-amount').exists()).toBe(true)
  })

  describe('API calls', () => {
    it('handles API exception', async () => {
      mockMutate.mockRejectedValue({ message: 'Ouch' })

      await wrapper.find('div.border-start button').trigger('click')
      await nextTick()

      expect(mockToastError).toHaveBeenCalledWith('Ouch')
    })

    it('handles successful API call when hideAmountGDT is false', async () => {
      mockMutate.mockResolvedValue({
        data: {
          updateUserInfos: {
            validValues: 1,
          },
        },
      })

      await wrapper.find('div.border-start button').trigger('click')
      await nextTick()

      expect(mockMutate).toHaveBeenCalledWith({
        hideAmountGDT: true,
      })
      expect(mockSetHideAmountGDT).toHaveBeenCalledWith(true)
      // ⛔ No toast: the whole result of this switch is on screen the moment it lands, and
      // switched quickly back and forth they piled up. What the screen cannot show is a
      // FAILED save -- that is why toastError stays, and it has a test of its own above.
      expect(mockToastSuccess).not.toHaveBeenCalled()

      // Verify that the component updates its display
      expect(wrapper.find('.gradido-global-color-accent').text()).toBe('asterisks')
    })

    it('handles successful API call when hideAmountGDT is true', async () => {
      mockHideAmountGDT.value = true
      await nextTick()

      mockMutate.mockResolvedValue({
        data: {
          updateUserInfos: {
            validValues: 1,
          },
        },
      })

      await wrapper.find('div.border-start button').trigger('click')
      await nextTick()

      expect(mockMutate).toHaveBeenCalledWith({
        hideAmountGDT: false,
      })
      expect(mockSetHideAmountGDT).toHaveBeenCalledWith(false)
      // ⛔ No toast: the whole result of this switch is on screen the moment it lands, and
      // switched quickly back and forth they piled up. What the screen cannot show is a
      // FAILED save -- that is why toastError stays, and it has a test of its own above.
      expect(mockToastSuccess).not.toHaveBeenCalled()

      // Verify that the component updates its display
      expect(wrapper.find('.gradido-global-color-accent').text()).toBe('123.45 GDT')
    })
  })
})
