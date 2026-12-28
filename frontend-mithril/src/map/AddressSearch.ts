// AI-GENERATED — not an architecture reference
import './AddressSearch.css'
import m from 'mithril'
import { TypeAhead } from '@/data/TypeAhead'
import type { Address, Position } from './Address.schema'
import { searchAddresses } from './searchAddresses'

const MIN_LETTERS = 3

export type AddressSearchAttrs = {
  /** the input's; the ids of the list and its addresses hang off it */
  id: string
  /** what is searched here: names the lens and the field */
  label: string
  /** where the map looks: addresses near it come first */
  near: () => Position
  onpick: (address: Address) => void
}

/**
 * The search for an address on a map: a lens, the field it opens, and the addresses found as a
 * list (WAI-ARIA's combobox). ↓ and ↑ go round them, Enter or a tap picks one. Picking and Escape
 * close the field.
 */
export class AddressSearch implements m.ClassComponent<AddressSearchAttrs> {
  #open = false
  #typed = ''
  #active = 0
  // the list #active points into
  #listed?: Address[]
  // where the map looks when the typing rests, not when it began
  #near!: () => Position
  readonly #search = new TypeAhead((query: string) => searchAddresses(query, this.#near()))
  #lens?: HTMLElement

  oninit({ attrs: { near } }: m.Vnode<AddressSearchAttrs>) {
    this.#near = near
  }

  onremove() {
    this.#search.stop()
  }

  get #addresses() {
    const addresses = this.#search.lastAnswer ?? []
    // a new list starts at its first address: one picked by arrows in the old may be past its end
    if (addresses !== this.#listed) {
      this.#listed = addresses
      this.#active = 0
    }
    return addresses
  }

  #type(typed: string) {
    this.#typed = typed
    this.#active = 0
    const query = typed.trim()
    this.#search.type(query.length < MIN_LETTERS ? undefined : query)
  }

  #close() {
    this.#type('')
    this.#open = false
    // the field that had the focus goes
    this.#lens?.focus()
  }

  #pick(address: Address, onpick: AddressSearchAttrs['onpick']) {
    this.#close()
    onpick(address)
  }

  #onkeydown(event: KeyboardEvent, onpick: AddressSearchAttrs['onpick']) {
    const { length } = this.#addresses
    if (event.key === 'Escape') {
      this.#close()
    } else if (length && event.key === 'Enter') {
      event.preventDefault()
      this.#pick(this.#addresses[this.#active], onpick)
    } else if (length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      this.#active = (this.#active + (event.key === 'ArrowDown' ? 1 : length - 1)) % length
    }
  }

  view({ attrs: { id, label, near, onpick } }: m.Vnode<AddressSearchAttrs>) {
    this.#near = near
    const found = this.#addresses.length > 0
    return m('.address-search', [
      m(
        'button.address-search-lens',
        {
          type: 'button',
          title: label,
          'aria-label': label,
          'aria-expanded': String(this.#open),
          'aria-controls': this.#open ? id : undefined,
          oncreate: ({ dom }: m.VnodeDOM) => {
            this.#lens = dom as HTMLElement
          },
          onclick: () => {
            if (this.#open) {
              this.#close()
            } else {
              this.#open = true
            }
          },
        },
        m(
          'svg',
          { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' },
          m(
            'g',
            {
              fill: 'none',
              stroke: 'currentColor',
              'stroke-width': 1.6,
              'stroke-linecap': 'round',
            },
            [m('circle', { cx: 7, cy: 7, r: 4.25 }), m('path', { d: 'M10.2 10.2 14 14' })],
          ),
        ),
      ),
      this.#open &&
        m('.address-search-box', [
          m('input.address-search-input', {
            id,
            type: 'text',
            role: 'combobox',
            autocomplete: 'off',
            placeholder: label,
            'aria-label': label,
            'aria-autocomplete': 'list',
            'aria-expanded': String(found),
            'aria-controls': found ? `${id}-addresses` : undefined,
            'aria-activedescendant': found ? `${id}-address-${this.#active}` : undefined,
            value: this.#typed,
            oncreate: ({ dom }: m.VnodeDOM) => (dom as HTMLInputElement).focus(),
            oninput: ({ target }: { target: HTMLInputElement }) => this.#type(target.value),
            onkeydown: (event: KeyboardEvent) => this.#onkeydown(event, onpick),
          }),
          found &&
            m(
              'ul.address-search-list',
              { id: `${id}-addresses`, role: 'listbox', 'aria-label': label },
              this.#addresses.map((address, index) =>
                m(
                  'li.address-search-item',
                  {
                    id: `${id}-address-${index}`,
                    role: 'option',
                    class: index === this.#active ? 'is-active' : '',
                    'aria-selected': String(index === this.#active),
                    onclick: () => this.#pick(address, onpick),
                  },
                  address.label,
                ),
              ),
            ),
        ]),
    ])
  }
}
