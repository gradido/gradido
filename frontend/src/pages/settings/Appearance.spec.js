// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { walletStore } from '@test/walletStore'
import { BCol, BRow } from 'bootstrap-vue-next'
import { Appearance } from './Appearance'
import { SettingsSection } from '@/components/UserSettings/SettingsSection'
import { HomeScreenSetting } from '@/components/Auth/HomeScreenHint'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))
// The store sets the language on the app's own i18n, which needs the real vue-i18n.
vi.mock('@/i18n', () => ({ default: { global: { locale: { value: 'en' } } } }))
// The menu itself saves through the server; its own spec holds that.
vi.mock('@/components/LanguageSwitch2', () => ({
  LanguageSwitch2: { name: 'LanguageSwitch2', template: '<div data-test="language-switch" />' },
}))

const mountAppearance = () =>
  mount(Appearance, {
    global: {
      plugins: [walletStore({ themeMode: 'system' })],
      // The real section: the class under test has to arrive on ITS card.
      components: { SettingsSection },
      stubs: {
        BRow,
        BCol,
        BFormRadioGroup: true,
        RouterLink: true,
      },
      mocks: { $t: (key) => key },
    },
  })

describe('the appearance section', () => {
  /**
   * The settings card clips what reaches past it (`.gradido-border-radius` sets
   * `overflow: hidden`). The language menu opens downwards and is taller than what is left
   * of this short card, so its last languages lay below the edge, out of reach.
   */
  it('does not clip the language menu that opens out of its card', () => {
    const wrapper = mountAppearance()
    const card = wrapper.find('.card')

    expect(card.find('[data-test="language-switch"]').exists()).toBe(true)
    // The control: this is the card that clips by default.
    expect(card.classes()).toContain('gradido-border-radius')
    expect(card.classes()).toContain('overflow-visible')
  })

  /**
   * The place to find the way onto the device again once the hint on the overview is closed.
   * What it shows, and where, is the component's own spec; that the page carries it, on its card,
   * is held here.
   */
  it('carries the way to Gradido as an app on its card', () => {
    const wrapper = mountAppearance()
    expect(wrapper.find('.card').findComponent(HomeScreenSetting).exists()).toBe(true)
  })
})
