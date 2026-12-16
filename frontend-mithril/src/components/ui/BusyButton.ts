import m from 'mithril'
import { LOADING_SPINNER_THRESHOLD_MS } from '@/data/const'
import { t } from '@/i18n'

export type BusyButtonAttrs = {
  /** What the button is drawn as, `btn` where none is given: an icon alone gives its own. */
  baseClass?: string
  /** What the button starts. While the promise it returns is open, the button is locked. */
  onclick?: (event: MouseEvent) => unknown
  /** Locked from outside: the button of a form, while the form is sending. */
  busy?: boolean
  class?: string
  type?: 'button' | 'submit'
  /** the form it sends where it stands outside it (a window's footer): Enter in the form clicks it */
  form?: string
  disabled?: boolean
  'aria-label'?: string
  'aria-pressed'?: string
  'data-test'?: string
}

/**
 * A button for what the member starts (send, save): locked, with a small spinner, until the
 * answer is here -- a second click sends nothing twice. Every other attribute goes to the
 * button as it is.
 */
export class BusyButton implements m.ClassComponent<BusyButtonAttrs> {
  #busy = false
  #showingSpinner = false

  view({
    attrs: { onclick, busy: busyOutside, baseClass = 'btn', ...button },
    children,
  }: m.Vnode<BusyButtonAttrs>) {
    const spinning = busyOutside || (this.#busy && this.#showingSpinner)
    return m(
      'button',
      {
        type: 'button',
        ...button,
        class: [baseClass, button.class, spinning && 'position-relative'].filter(Boolean).join(' '),
        disabled: busyOutside || this.#busy || button.disabled,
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
      // a form's sending has no click to time: its spinner comes at once. The words stay,
      // unseen, and keep the button's width
      spinning
        ? [
            m('span.invisible', children),
            m(
              'span.position-absolute.top-50.start-50.translate-middle',
              m('span.spinner-border.spinner-border-sm', { 'aria-hidden': 'true' }),
              m('span.visually-hidden', t('wait.loading')),
            ),
          ]
        : children,
    )
  }
}
