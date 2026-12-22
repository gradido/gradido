// AI-GENERATED — not an architecture reference

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushPromises, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GradidoAddressCopy } from './GradidoAddressCopy'

vi.mock('@/config', () => ({
  default: { COMMUNITY_URL: 'https://ki-playground.gradido.net' },
}))

const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()
vi.mock('@/composables/useToast', () => ({
  useAppToast: () => ({ toastSuccess: mockToastSuccess, toastError: mockToastError }),
}))

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} } })

const wrapperFor = (alias = 'bernd', props = {}) =>
  mount(GradidoAddressCopy, {
    props: { alias, ...props },
    global: { plugins: [i18n] },
  })

// The page behind the address itself: there the whole address is the copy button.
const unlinked = (alias = 'bernd') => wrapperFor(alias, { linked: false })

describe('GradidoAddressCopy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the address without a scheme', () => {
    expect(wrapperFor().text()).toBe('ki-playground.gradido.net/u/bernd')
  })

  // Shown without a scheme, copied with one: without it many phone cameras and chat clients
  // do not offer to open the address at all.
  it('copies the address WITH the scheme', async () => {
    const writeText = vi.fn()
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await wrapperFor().find('button').trigger('click')

    expect(writeText).toHaveBeenCalledWith('https://ki-playground.gradido.net/u/bernd')
    expect(mockToastSuccess).toHaveBeenCalledWith('gradidoid-copied-to-clipboard')
    expect(mockToastError).not.toHaveBeenCalled()
  })

  // On the public profile page this control is the whole instruction -- copy the address,
  // paste it into your own account. Saying "copied" when nothing was copied would leave the
  // visitor pasting an empty clipboard and never knowing why.
  it('says nothing was copied when the write is refused', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await wrapperFor().find('button').trigger('click')
    await flushPromises()

    expect(mockToastSuccess).not.toHaveBeenCalled()
    expect(mockToastError).toHaveBeenCalledWith('gradidoid-not-copied')
  })

  // The other way to fail, and it is not a rejected promise: without TLS and in some of the
  // browsers built into other apps there is no clipboard at all, so the call throws on the
  // spot and a `.catch` on the promise would never run. A QR code on paper is opened by
  // whatever browser the phone happens to launch.
  it('survives a browser without a clipboard', async () => {
    vi.stubGlobal('navigator', {})

    await wrapperFor().find('button').trigger('click')
    await flushPromises()

    expect(mockToastSuccess).not.toHaveBeenCalled()
    expect(mockToastError).toHaveBeenCalledWith('gradidoid-not-copied')
  })

  /**
   * "With one click straight to the page, and a copy icon behind it" (Bernd, 22.12.2026): the
   * address is a link to the page behind it, and the copy button stands after it.
   */
  describe('as a link with a copy button behind it', () => {
    it('links the address, with the scheme, in a new tab', () => {
      const link = wrapperFor().find('[data-test="gradido-address-link"]')

      expect(link.element.tagName).toBe('A')
      expect(link.attributes('href')).toBe('https://ki-playground.gradido.net/u/bernd')
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toContain('noopener')
      expect(link.text()).toBe('ki-playground.gradido.net/u/bernd')
    })

    // The copy button is not inside the link: a click on the icon copies and opens nothing.
    it('puts the copy button behind the link, outside it, with a name', () => {
      const wrapper = wrapperFor()
      const button = wrapper.find('[data-test="gradido-address-copy"]')

      expect(button.element.tagName).toBe('BUTTON')
      expect(button.attributes('type')).toBe('button')
      expect(button.attributes('aria-label')).toBe('copy-to-clipboard')
      expect(button.element.closest('a')).toBeNull()
      expect(button.element.previousElementSibling).toBe(
        wrapper.find('[data-test="gradido-address-link"]').element,
      )
      expect(button.html()).toContain('<svg')
      expect(wrapper.find('[data-test="gradido-address-link"]').html()).not.toContain('<svg')
    })

    // Not a space, not a line end inside the address: read as it stands in the page.
    it('is two parts in the link, the community and the rest, with nothing between them', () => {
      const wrapper = wrapperFor()

      expect(wrapper.findAll('.address-part').map((part) => part.text())).toEqual([
        'ki-playground.gradido.net',
        '/u/bernd',
      ])
      expect(wrapper.find('[data-test="gradido-address-link"]').element.textContent).toBe(
        'ki-playground.gradido.net/u/bernd',
      )
    })

    // jsdom lays nothing out, so the stylesheet says it -- read without its comments. The link
    // breaks between its parts, and the last part leaves the copy button its room: with less
    // than 2em a Gradido ID on a 320px phone left the icon alone on a line (measured in Chrome).
    it('keeps the icon on the line of the name, in the stylesheet', () => {
      const style = readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), 'GradidoAddressCopy.module.scss'),
        'utf8',
      ).replace(/\/\*[\s\S]*?\*\//g, '')
      // The body of the first rule whose selector list starts with `selector`.
      const rule = (selector) => {
        const start = style.indexOf(`\n${selector}`)
        return start < 0 ? '' : style.slice(style.indexOf('{', start), style.indexOf('}', start))
      }

      expect(rule('.gradido-address {')).toMatch(/white-space:\s*nowrap/)
      expect(rule('.gradido-address a:global(.address-link),')).toMatch(/white-space:\s*normal/)
      expect(rule('.gradido-address :global(.address-part:last-child)')).toMatch(
        /max-width:\s*calc\(100% - 2em\)/,
      )
    })
  })

  // A button, not an anchor: an anchor without a target is in no tab order, so the address
  // would be out of reach for anybody working without a mouse.
  it('offers the control to the keyboard on the page behind the address', () => {
    const wrapper = unlinked()

    expect(wrapper.find('button').attributes('type')).toBe('button')
    expect(wrapper.find('a').exists()).toBe(false)
  })

  // Bernd's decision on the mockup: the icon sits behind the address, not in front of it.
  it('puts the copy icon behind the address', () => {
    const html = unlinked().html()

    // The imported icon renders as an svg.
    expect(html.indexOf('ki-playground')).toBeLessThan(html.indexOf('<svg'))
  })

  /**
   * On a window of 320px and less the top bar has no room for the whole address. It breaks
   * before the namespace then: the community on one line, `/u/name` with the icon on the
   * next (Bernd, 06.10.2026).
   */
  describe('where the address does not fit on one line', () => {
    it('is two parts, the community and the rest, with nothing between them', () => {
      const wrapper = unlinked()
      const parts = wrapper.findAll('.address-part')

      expect(parts.map((part) => part.text())).toEqual(['ki-playground.gradido.net', '/u/bernd'])
      // Not a space, not a line end: read as it stands in the page, untrimmed.
      expect(wrapper.find('button').element.textContent.trim()).toBe(
        'ki-playground.gradido.net/u/bernd',
      )
    })

    // An icon outside the parts wraps alone under a long name.
    it('keeps the copy icon inside the last part', () => {
      const wrapper = unlinked()

      expect(wrapper.find('[data-test="gradido-address-path"]').html()).toContain('<svg')
      expect(wrapper.find('[data-test="gradido-address-host"]').html()).not.toContain('<svg')
    })

    // jsdom lays nothing out, so the stylesheet says it -- read without its comments.
    it('moves each part as a whole and breaks inside one only as the last resort, in the stylesheet', () => {
      // The style module: the part's rule stands under the button's class (`:global(.address-part)`).
      const style = readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), 'GradidoAddressCopy.module.scss'),
        'utf8',
      ).replace(/\/\*[\s\S]*?\*\//g, '')
      const rule = (selector) =>
        style.match(new RegExp(`(?:\\n|:global\\()${selector}\\)?\\s*\\{([^}]*)\\}`))?.[1] ?? ''

      expect(rule('\\.address-part')).toMatch(/display:\s*inline-block/)
      expect(rule('\\.address-part')).toMatch(/max-width:\s*100%/)
      expect(rule('\\.copy-clipboard-button')).toMatch(/overflow-wrap:\s*anywhere/)
      expect(rule('\\.copy-clipboard-button')).toMatch(/text-align:\s*inherit/)
    })
  })

  // The address is built from whatever it is handed, so an account from before the user name
  // became compulsory carries its Gradido ID here and stays reachable.
  it('takes a Gradido ID as readily as a user name', () => {
    expect(wrapperFor('8f3a1c7e-42b9-4d61-9c07-1e5a2b8d3f40').text()).toBe(
      'ki-playground.gradido.net/u/8f3a1c7e-42b9-4d61-9c07-1e5a2b8d3f40',
    )
  })
})
