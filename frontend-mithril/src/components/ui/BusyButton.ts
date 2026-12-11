import m from 'mithril'
import { LOADING_SPINNER_THRESHOLD_MS } from '@/data/const'

type Attrs = m.Attributes & {
  /** What the button is drawn as, `btn` where none is given: an icon alone gives its own. */
  baseClass?: string
  /** What the button starts. While the promise it returns is open, the button is locked. */
  onclick?: (event: MouseEvent) => unknown
}

/**
 * A button for what the member starts (send, save): locked, with a small spinner, until the
 * answer is here -- a second click sends nothing twice. Every other attribute goes to the
 * button as it is.
 */
export class BusyButton implements m.ClassComponent<Attrs> {
  #busy = false
  #showingSpinner = false

  view({ attrs: { onclick, baseClass = 'btn', ...button }, children }: m.Vnode<Attrs>) {
    const showingSpinner = this.#busy && this.#showingSpinner
    return m(
      'button',
      {
        type: 'button',
        ...button,
        class: [baseClass, button.class].filter(Boolean).join(' '),
        disabled: this.#busy || button.disabled,
        onclick: async (event?: MouseEvent) => {
          // `disabled` comes with the next redraw, a frame later: a second click before it
          // would start it twice -- nor does it what a click does by default (a link around it)
          if (this.#busy) {
            event?.preventDefault()
            return
          }
          this.#busy = true
          try {
            if (onclick) {
              const clickPromise = onclick(event as MouseEvent)
              const showingSpinnerTimeout = setTimeout(() => {
                this.#showingSpinner = true
                m.redraw()
              }, LOADING_SPINNER_THRESHOLD_MS)
              await clickPromise
              clearTimeout(showingSpinnerTimeout)
              this.#showingSpinner = false
            }
          } catch (e) {
            // Mithril redraws after a handler's promise only where it is fulfilled: after a
            // throw the button would stay locked
            m.redraw()
            throw e
          } finally {
            this.#busy = false
          }
        },
      },
      showingSpinner
        ? m('span.spinner-border.spinner-border-sm.me-2', { 'aria-hidden': 'true' })
        : children,
    )
  }
}
