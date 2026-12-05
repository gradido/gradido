// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { HomeScreenSetting, HomeScreenTile } from './HomeScreenHint'
import { HOME_SCREEN_HINT_CLOSED_KEY } from '@/utils/homeScreenHint'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))

// Which device the page is drawn on. The rest of the module is the real one: the closing is kept
// in the device's storage, and that is part of what is held here.
const device = vi.hoisted(() => ({ iPhone: false }))
vi.mock('@/utils/homeScreenHint', async (original) => ({
  ...(await original()),
  homeScreenHintWanted: () => device.iPhone,
}))

// The browser's offer, as utils/installOffer.js hands it on: its own spec holds how it is caught.
const offer = vi.hoisted(() => ({ offered: false, watchers: new Set(), install: () => {} }))
vi.mock('@/utils/installOffer', () => ({
  installOffered: () => offer.offered,
  watchInstallOffer: (watcher) => {
    offer.watchers.add(watcher)
    return () => offer.watchers.delete(watcher)
  },
  install: () => offer.install(),
}))
const announce = async (offered) => {
  offer.offered = offered
  for (const watcher of offer.watchers) watcher()
  await nextTick()
}

const mounted = []
const mountOf = (component) => {
  const wrapper = mount(component, { global: { stubs: { BContainer: false } } })
  mounted.push(wrapper)
  return wrapper
}

beforeEach(() => {
  device.iPhone = false
  offer.offered = false
  offer.watchers.clear()
  offer.install = vi.fn()
  localStorage.clear()
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

describe('the app hint as a tile of the overview', () => {
  it('shows nothing where the device can take no app', () => {
    expect(mountOf(HomeScreenTile).find('[data-test="home-screen-tile"]').exists()).toBe(false)
  })

  it('shows the way of an iPhone until it is closed, and keeps it closed on the device', async () => {
    device.iPhone = true
    const tile = mountOf(HomeScreenTile)
    expect(tile.find('[data-test="home-screen-tile"]').exists()).toBe(true)
    expect(tile.text()).toContain('homeScreen.share')
    expect(tile.text()).toContain('homeScreen.add')

    await tile.find('button.btn-close').trigger('click')
    expect(tile.find('[data-test="home-screen-tile"]').exists()).toBe(false)
    expect(localStorage.getItem(HOME_SCREEN_HINT_CLOSED_KEY)).toBe('closed')
    // the same entry as under the sign-in form: closed there, it does not come back here
    expect(mountOf(HomeScreenTile).find('[data-test="home-screen-tile"]').exists()).toBe(false)
  })

  it('comes with the browser offer, also after it is painted, and hands the click on', async () => {
    const tile = mountOf(HomeScreenTile)
    expect(tile.find('[data-test="home-screen-tile"]').exists()).toBe(false)

    await announce(true)
    expect(tile.text()).toContain('homeScreen.installIntro')
    await tile.find('button.btn-gradido').trigger('click')
    expect(offer.install).toHaveBeenCalledTimes(1)

    // the offer holds for one dialog only
    await announce(false)
    expect(tile.find('[data-test="home-screen-tile"]').exists()).toBe(false)
  })

  it('stops listening for the offer once it is gone from the page', () => {
    mountOf(HomeScreenTile).unmount()
    expect(offer.watchers.size).toBe(0)
  })
})

describe('the app hint in the settings', () => {
  it('shows the way of an iPhone also after the hint was closed, with nothing to close', () => {
    device.iPhone = true
    localStorage.setItem(HOME_SCREEN_HINT_CLOSED_KEY, 'closed')
    const setting = mountOf(HomeScreenSetting)
    expect(setting.find('[data-test="settings-home-screen"]').exists()).toBe(true)
    expect(setting.text()).toContain('homeScreen.share')
    expect(setting.find('button.btn-close').exists()).toBe(false)
  })

  it('offers the browser offer wherever it stands, and nothing without it', async () => {
    const setting = mountOf(HomeScreenSetting)
    expect(setting.find('[data-test="settings-home-screen"]').exists()).toBe(false)

    await announce(true)
    await setting.find('button.btn-gradido').trigger('click')
    expect(offer.install).toHaveBeenCalledTimes(1)
  })
})
