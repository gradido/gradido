// AI-GENERATED — not an architecture reference

import { renderQrCodeCanvas } from 'shared/browser'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { createRouter, createWebHistory } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OwnCodeView } from './OwnCodeView'

vi.mock('../../../../shared/src/print/qrCode', () => ({ renderQrCodeCanvas: vi.fn() }))

const canvasFor = (link) => ({ toDataURL: () => `drawn:${link}` })

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  messages: { en: { 'my-codes': { back: 'Back' } } },
})

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/overview', component: { template: '<div />' }, meta: { requiresAuth: true } },
    { path: '/somewhere', component: { template: '<div />' }, meta: { requiresAuth: true } },
    { path: '/login', component: { template: '<div />' } },
  ],
})

const mountView = (props = {}) =>
  mount(OwnCodeView, {
    props: { title: 'My card', ...props },
    global: { plugins: [i18n, router] },
  })

describe('OwnCodeView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    renderQrCodeCanvas.mockImplementation((link) => Promise.resolve(canvasFor(link)))
  })

  it('draws the code it is given', async () => {
    const wrapper = mountView({ link: 'https://example.test/dk/DK-1' })
    await flushPromises()

    expect(renderQrCodeCanvas).toHaveBeenCalledWith('https://example.test/dk/DK-1')
    expect(wrapper.find('[data-test="own-code-picture"]').attributes('src')).toBe(
      'drawn:https://example.test/dk/DK-1',
    )
  })

  /**
   * The empty link is a real state, not an oversight: the thank-you card has none until its
   * card is known, and none at all while the card function is off. Drawing an empty string
   * would put a code on the screen that leads nowhere.
   */
  it('draws nothing without a link, and does not ask the generator', async () => {
    const wrapper = mountView({ link: '' })
    await flushPromises()

    expect(renderQrCodeCanvas).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="own-code-picture"]').exists()).toBe(false)
  })

  it('draws once the link arrives late', async () => {
    const wrapper = mountView({ link: '' })
    await flushPromises()

    await wrapper.setProps({ link: 'https://example.test/dk/DK-2' })
    await flushPromises()

    expect(wrapper.find('[data-test="own-code-picture"]').attributes('src')).toBe(
      'drawn:https://example.test/dk/DK-2',
    )
  })

  /**
   * ⚠️ The reason the round counter exists. Two draws can be in flight at once, and the one
   * that finishes LAST is not necessarily the current one -- an older drawing landing second
   * would leave a code on the screen that no longer belongs to this page.
   *
   * Here the first draw is deliberately resolved after the second.
   */
  it('keeps the newest code when an older drawing finishes last', async () => {
    const pending = []
    renderQrCodeCanvas.mockImplementation(
      (link) => new Promise((resolve) => pending.push(() => resolve(canvasFor(link)))),
    )

    const wrapper = mountView({ link: 'first' })
    await wrapper.setProps({ link: 'second' })

    expect(pending).toHaveLength(2)
    pending[1]()
    await flushPromises()
    pending[0]()
    await flushPromises()

    expect(wrapper.find('[data-test="own-code-picture"]').attributes('src')).toBe('drawn:second')
  })

  /**
   * The coin in the middle comes from our own server, so this only happens when the wallet's
   * own assets are unreachable. It must not take the page down with it: the way out has to
   * stay, or somebody is stuck on a bare screen with no chrome around it.
   */
  it('survives a drawing that fails, and keeps the way out', async () => {
    renderQrCodeCanvas.mockRejectedValue(new Error('no coin'))

    const wrapper = mountView({ link: 'https://example.test/dk/DK-3' })
    await flushPromises()

    expect(wrapper.find('[data-test="own-code-picture"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="own-code-back"]').exists()).toBe(true)
  })

  /**
   * The page for showing Gradido to somebody opens this view in its first door, under a
   * heading of its own. The head goes there; the picture and its alternative text stay, and
   * that is the half this checks -- a head-less view that also lost its code would pass a
   * test that only looked for the missing arrow.
   */
  it('leaves its head out where the page around it has one, and still draws the code', async () => {
    const wrapper = mountView({ link: 'https://example.test/u/alice', showHead: false })
    await flushPromises()

    expect(wrapper.find('[data-test="own-code-head"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="own-code-back"]').exists()).toBe(false)
    const picture = wrapper.find('[data-test="own-code-picture"]')
    expect(picture.attributes('src')).toBe('drawn:https://example.test/u/alice')
    expect(picture.attributes('alt')).toBe('My card')
  })

  it('brings its head by default', () => {
    const wrapper = mountView({ link: '' })

    expect(wrapper.find('[data-test="own-code-head"]').text()).toContain('My card')
  })

  /**
   * The title is the page's heading on a phone and used to be its smallest writing, in a
   * fixed 18px beside the arrow. It takes its size from the same class the pages give the
   * sentence under the code, so the two are the same size by construction.
   */
  it('sets the title in the size of the sentence under the code', () => {
    const wrapper = mountView({ link: '' })

    const title = wrapper.find('[data-test="own-code-title"]')
    expect(title.text()).toBe('My card')
    expect(title.classes()).toContain('fs-5')
  })

  /**
   * jsdom lays nothing out, so the three rules that carry the new head are read off the
   * source -- comments stripped first, because this file explains them in prose.
   */
  describe('the head in the stylesheet', () => {
    // The style module: every rule stands under the root's class (`:global(.own-code-head)`).
    const style = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'OwnCodeView.module.scss'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    const rule = (selector, from = style) =>
      from.match(new RegExp(`${selector.replace('.', '\\.')}\\)\\s*\\{([^}]*)\\}`))?.[1] ?? ''

    it('gives the arrow a line of its own: the head is not a flex row any more', () => {
      expect(rule('.own-code-head')).not.toMatch(/display:\s*flex/)
    })

    it('centres the title over the code and leaves its size to fs-5', () => {
      expect(rule('.own-code-title')).toMatch(/text-align:\s*center/)
      expect(rule('.own-code-title')).not.toMatch(/font-size/)
    })

    it('takes the head away where the layout brings navbar and heading back', () => {
      const desk = style.match(/@media\s*\(width >= 1025px\)\s*\{([\s\S]*?\})\s*\}/)?.[1] ?? ''
      expect(rule('.own-code-head', desk)).toMatch(/display:\s*none/)
    })
  })

  it('goes back where it came from', async () => {
    await router.push('/somewhere')
    await router.isReady()
    const back = vi.spyOn(router, 'back').mockImplementation(() => {})
    vi.spyOn(router.options.history, 'state', 'get').mockReturnValue({ back: '/somewhere' })
    const wrapper = mountView({ link: '' })

    await wrapper.find('[data-test="own-code-back"]').trigger('click')

    expect(back).toHaveBeenCalled()
  })

  // The loop of 08.10.2026: session run out, sign-in form, sign in, back on this page -- and
  // the arrow stepped back to the form. On a phone it is the only way out of the page.
  it('goes to the overview instead of back to the sign-in form', async () => {
    const wrapper = mountView({ link: '' })
    const back = vi.spyOn(router, 'back').mockImplementation(() => {})
    const push = vi.spyOn(router, 'push')
    vi.spyOn(router.options.history, 'state', 'get').mockReturnValue({ back: '/login' })

    await wrapper.find('[data-test="own-code-back"]').trigger('click')

    expect(back).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/overview')
  })

  // Opened from a bookmark or a typed address there is no "came from", and `router.back()`
  // would leave the browser on whatever stood there before the wallet.
  it('goes to the overview when there is nothing to go back to', async () => {
    const wrapper = mountView({ link: '' })
    const push = vi.spyOn(router, 'push')
    vi.spyOn(router.options.history, 'state', 'get').mockReturnValue({ back: null })

    await wrapper.find('[data-test="own-code-back"]').trigger('click')

    expect(push).toHaveBeenCalledWith('/overview')
  })
})
