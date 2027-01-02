// AI-GENERATED — not an architecture reference
import './EmojiPicker.css'
import { EMOJI_ROWS, emojiKeysOf } from '@frontend/utils/emojiChoice'
import { emojiGridStep } from '@frontend/utils/emojiGridKeys'
import { insertAtCaret } from '@frontend/utils/insertAtCaret'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import emoticon from '~icons/mdi/emoticon-happy-outline'

export type EmojiPickerAttrs = {
  /** the id of the text field the emoji go into */
  fieldId: string
  /** in the upper right corner of the nearest positioned ancestor, out of the flow: a form's field */
  corner?: boolean
}

type GridSpot = { row: number; column: number }

// between the choice and what it hangs from, and what it keeps clear of the screen's edges
const GAP = 6
const EDGE = 8

let lastId = 0

// a press takes no focus: the caret stays in the field, where it shows where the emoji goes
function keepFocus(event: MouseEvent) {
  event.preventDefault()
}

/**
 * The smiley and the wallet's own choice of emoji, for one text field. It writes into the field as
 * a keyboard would (`insertAtCaret`): whoever holds the field hears its `input`. The choice stays
 * open for the next emoji, closes on Esc, on a press elsewhere and behind a focus that goes
 * elsewhere. It hangs over the page in the screen's own pixels: in the flow it moved what stood
 * under it, and from an ancestor a small window cut it off.
 */
export class EmojiPicker implements m.ClassComponent<EmojiPickerAttrs> {
  readonly #panelId = `emoji-panel-${++lastId}`
  #open = false
  // where the choice hangs; none until it is placed
  #spot?: { left: number; top: number }
  // the emoji the keyboard stands on: the grid's one stop for Tab
  #at: GridSpot = { row: 0, column: 0 }
  #said = ''
  #root?: HTMLElement
  #fieldId = ''
  // after the next draw: the choice is there to be placed, the emoji to take the focus
  #afterDraw?: 'place' | 'focus'

  #field() {
    const field = document.getElementById(this.#fieldId)
    return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null
  }

  #panel() {
    return this.#root?.querySelector<HTMLElement>('.emoji-picker-panel')
  }

  // over what the smiley is put into, at its right end; under it where there is no room above;
  // never out of the screen. Not while the pointer is on it: a field that grows with its emoji
  // must not move them from under the pointer
  readonly #place = () => {
    const panel = this.#panel()
    const hold = this.#root?.offsetParent ?? this.#root
    if (!panel || !hold) {
      return
    }
    const anchor = hold.getBoundingClientRect()
    const { width, height } = panel.getBoundingClientRect()
    const above = anchor.top - GAP - height
    const below = anchor.bottom + GAP
    const lowest = window.innerHeight - EDGE - height
    let top = above
    if (above < EDGE) {
      top = below <= lowest ? below : EDGE - above <= below - lowest ? EDGE : Math.max(EDGE, lowest)
    }
    const right = document.documentElement.clientWidth - EDGE - width
    this.#spot = { left: Math.max(EDGE, Math.min(anchor.right - width, right)), top }
    m.redraw()
  }

  readonly #follow = () => {
    if (!this.#panel()?.matches(':hover')) {
      this.#place()
    }
  }

  readonly #closeUnlessOurs = (event: Event) => {
    const target = event.target instanceof Node ? event.target : null
    if (!this.#root?.contains(target) && target !== this.#field()) {
      this.#close()
      m.redraw()
    }
  }

  // Esc closes the choice and nothing more: caught before a window around it closes on it
  readonly #closeByKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      event.preventDefault()
      this.#close(true)
      m.redraw()
    }
  }

  #listen() {
    document.addEventListener('keydown', this.#closeByKey, true)
    document.addEventListener('pointerdown', this.#closeUnlessOurs, true)
    document.addEventListener('focusin', this.#closeUnlessOurs)
    document.addEventListener('scroll', this.#follow, true)
    window.addEventListener('resize', this.#follow)
  }

  #stopListening() {
    document.removeEventListener('keydown', this.#closeByKey, true)
    document.removeEventListener('pointerdown', this.#closeUnlessOurs, true)
    document.removeEventListener('focusin', this.#closeUnlessOurs)
    document.removeEventListener('scroll', this.#follow, true)
    window.removeEventListener('resize', this.#follow)
  }

  // A focus left on an emoji would be left on nothing: it goes into the field, after Esc also
  // from nowhere. A focus elsewhere stays.
  #close(byKey = false) {
    if (!this.#open) {
      return
    }
    const active = document.activeElement
    const toField =
      Boolean(this.#panel()?.contains(active)) || (byKey && (!active || active === document.body))
    this.#open = false
    this.#spot = undefined
    this.#said = ''
    this.#stopListening()
    if (toField) {
      this.#field()?.focus({ preventScroll: true })
    }
  }

  // Opened by the keyboard (a click without a pointer) the focus goes to the emoji it stood on
  // last; by a click into the field, where the caret shows where the emoji goes.
  #toggle(event: MouseEvent) {
    if (this.#open) {
      this.#close()
      return
    }
    this.#open = true
    this.#listen()
    this.#afterDraw = event.detail === 0 ? 'focus' : 'place'
    if (event.detail !== 0) {
      this.#field()?.focus({ preventScroll: true })
    }
  }

  #focusEmoji({ row, column }: GridSpot) {
    this.#root
      ?.querySelector<HTMLElement>(`[data-row="${row}"][data-column="${column}"]`)
      ?.focus({ preventScroll: true })
  }

  // into the field; by the keyboard the focus comes back to the emoji, which the insertion took
  #pick(emoji: string, event: MouseEvent & { currentTarget: HTMLElement }) {
    const byKey = event.detail === 0
    if (!insertAtCaret(this.#field(), emoji)) {
      return
    }
    if (byKey) {
      event.currentTarget.focus({ preventScroll: true })
      this.#afterDraw = 'place'
    }
    // the same emoji twice is said twice: emptied first, the new words after the draw
    this.#said = ''
    requestAnimationFrame(() => {
      if (this.#open) {
        this.#said = t('emoji.inserted', { emoji })
        m.redraw()
      }
    })
  }

  oncreate({ dom }: m.VnodeDOM<EmojiPickerAttrs>) {
    if (dom instanceof HTMLElement) {
      this.#root = dom
    }
  }

  // placed first: an emoji takes the focus only once its panel is seen, a draw later
  onupdate() {
    if (!this.#afterDraw) {
      return
    }
    if (!this.#spot) {
      this.#place()
      return
    }
    if (this.#afterDraw === 'focus') {
      this.#focusEmoji(this.#at)
    }
    this.#afterDraw = undefined
  }

  onremove() {
    this.#stopListening()
  }

  #moreWords() {
    const keys = emojiKeysOf()
    return keys === 'mac'
      ? t('emoji.moreOnMac')
      : keys === 'windows'
        ? t('emoji.moreOnWindows')
        : ''
  }

  view({ attrs: { fieldId, corner } }: m.Vnode<EmojiPickerAttrs>) {
    this.#fieldId = fieldId
    const more = this.#moreWords()
    return m(
      '.emoji-picker',
      { class: corner ? 'is-corner' : '', 'data-test': 'emoji-picker' },
      m(
        'button.emoji-picker-toggle',
        {
          type: 'button',
          class: this.#open ? 'is-open' : '',
          'aria-label': t('emoji.insert'),
          title: t('emoji.insert'),
          'aria-expanded': String(this.#open),
          'aria-controls': this.#open ? this.#panelId : undefined,
          'data-test': 'emoji-picker-toggle',
          onmousedown: keepFocus,
          onclick: (event: MouseEvent) => this.#toggle(event),
        },
        icon(emoticon, { class: 'emoji-picker-toggle-icon', 'aria-hidden': 'true' }),
      ),
      this.#open &&
        m(
          '.emoji-picker-panel',
          {
            id: this.#panelId,
            // until placed: in the page, so that it has a size, and not seen
            style: this.#spot
              ? { left: `${this.#spot.left}px`, top: `${this.#spot.top}px` }
              : { left: '0px', top: '0px', visibility: 'hidden' },
            'data-test': 'emoji-picker-panel',
            onmousedown: keepFocus,
            onpointerleave: this.#place,
          },
          m(
            '.emoji-picker-grid',
            {
              role: 'grid',
              'aria-label': t('emoji.choice'),
              'data-test': 'emoji-picker-grid',
              onkeydown: (event: KeyboardEvent) => {
                const next = emojiGridStep(this.#at, event, EMOJI_ROWS[0].length)
                if (next) {
                  event.preventDefault()
                  this.#focusEmoji(next)
                }
              },
            },
            EMOJI_ROWS.map((row, r) =>
              m(
                '.emoji-picker-row',
                { key: r, role: 'row' },
                row.map((emoji, c) =>
                  m(
                    'span.emoji-picker-cell',
                    { key: emoji, role: 'gridcell' },
                    m(
                      'button.emoji-picker-emoji',
                      {
                        type: 'button',
                        tabindex: r === this.#at.row && c === this.#at.column ? 0 : -1,
                        'data-row': r,
                        'data-column': c,
                        'data-test': 'emoji-picker-emoji',
                        onclick: (event: MouseEvent & { currentTarget: HTMLElement }) =>
                          this.#pick(emoji, event),
                        onfocus: () => {
                          this.#at = { row: r, column: c }
                        },
                      },
                      emoji,
                    ),
                  ),
                ),
              ),
            ),
          ),
          more && m('p.emoji-picker-more', { 'data-test': 'emoji-picker-more' }, more),
          m(
            'p.visually-hidden',
            { role: 'status', 'data-test': 'emoji-picker-status' },
            this.#said,
          ),
        ),
    )
  }
}
