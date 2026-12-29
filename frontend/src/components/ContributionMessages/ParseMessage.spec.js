// AI-GENERATED — not an architecture reference
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { ParseMessage } from './ParseMessage'

// The component formats dates through useI18n, where the template read $d.
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    d: (date) => String(date),
    t: (key) => key,
  }),
}))

// What a moderator writes has to arrive as they wrote it. The bold markers are the
// only markup the member's side renders, so this is also the seam where a message --
// which comes from a person -- could otherwise inject HTML.
const render = (message) =>
  mount(ParseMessage, {
    props: { message, type: 'DIALOG' },
    global: {
      stubs: { BLink: true },
      mocks: { $d: (date) => String(date), $filters: { GDD: (value) => value } },
    },
  })

describe('ParseMessage', () => {
  it('renders bold markers as bold', () => {
    expect(render('Vielen **Dank** dafuer').html()).toContain('<strong>Dank</strong>')
  })

  it('renders bold that runs over a line break', () => {
    // The bold shortcut wraps whatever is selected, line breaks included. A dot in the
    // pattern does not match a newline, so such a message used to arrive with its
    // asterisks showing.
    const html = render('**Vielen Dank.\nWir haben ihn bestaetigt.**').html()
    expect(html).toContain('<strong>Vielen Dank.\nWir haben ihn bestaetigt.</strong>')
    expect(html).not.toContain('**')
  })

  it('keeps two bold runs apart instead of swallowing what lies between', () => {
    // The reason the widened pattern is safe: it is still lazy.
    const html = render('Hallo **Anna**,\n\nviele Gruesse\n**Das Team**').html()
    // Read out what each bold run actually contains. Asking the whole document
    // whether it holds "<strong> ... greeting ... </strong>" would be answered by
    // the span between the FIRST opening and the LAST closing tag, and pass on
    // broken output too.
    const bolded = [...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((match) => match[1])
    expect(bolded).toEqual(['Anna', 'Das Team'])
  })

  it("shows a link to files as the chat's card, and any other link as a link", () => {
    const file = 'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70'
    const wrapper = render(`Die Quittung: ${file}\nund https://gradido.net`)

    const cards = wrapper.findAll('[data-test="chat-file-card"]')
    expect(cards).toHaveLength(1)
    expect(cards[0].attributes('href')).toBe(file)
    expect(cards[0].text()).toContain('chatThread.fileCard')
    expect(wrapper.findAll('b-link-stub').map((link) => link.attributes('href'))).toEqual([
      'https://gradido.net',
    ])
  })

  it('escapes markup in the message instead of rendering it', () => {
    const html = render('<img src=x onerror=alert(1)> and **bold**').html()
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
    expect(html).toContain('<strong>bold</strong>')
  })

  it('shows the groups a history entry holds behind its amount, and none as none', () => {
    const record = 'Thu Oct 01 2026 00:00:00 GMT+0000\n---\nalt\n---\n20'
    const history = (message) =>
      mount(ParseMessage, {
        props: { message, type: 'HISTORY' },
        global: { stubs: { BLink: true }, mocks: { $filters: { GDD: (value) => value } } },
      }).text()
    expect(history(`${record}\n---\n#garten`)).toContain('#garten')
    expect(history(`${record}\n---\n`)).toContain('contribution.creationGroup.none')
    expect(history(record)).not.toContain('contribution.creationGroup.none')
  })
})
