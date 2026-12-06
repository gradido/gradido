// AI-GENERATED — not an architecture reference
import m from 'mithril'

type Attrs = m.Attributes & {
  /** What the button is drawn as, `btn` where none is given: an icon alone gives its own. */
  baseClass?: string
  /** What the button starts. While the promise it returns is open, the button is locked. */
  onclick?: (event: MouseEvent) => unknown
  /** Locked from outside: the button of a form, while the form is sending. */
  busy?: boolean
}

/**
 * A button for what the member starts (send, save): locked, with a small spinner, until the
 * answer is here -- a second click sends nothing twice. Every other attribute goes to the
 * button as it is.
 */
export class BusyButton implements m.ClassComponent<Attrs> {
  #busy = false

  view({
    attrs: { onclick, busy: busyOutside, baseClass = 'btn', ...button },
    children,
  }: m.Vnode<Attrs>) {
    const busy = busyOutside || this.#busy
    return m(
      'button',
      {
        type: 'button',
        ...button,
        class: [baseClass, button.class].filter(Boolean).join(' '),
        disabled: busy || button.disabled,
        onclick: async (event?: MouseEvent) => {
          // `disabled` comes with the next redraw, a frame later: a second click before it
          // would start it twice -- nor does it what a click does by default (a link around it)
          if (this.#busy) {
            event?.preventDefault()
            return
          }
          this.#busy = true
          try {
            await onclick?.(event as MouseEvent)
          } finally {
            this.#busy = false
            // Mithril redraws after a handler's promise only where it is fulfilled: after a
            // throw the button would stay locked
            m.redraw()
          }
        },
      },
      busy ? m('span.spinner-border.spinner-border-sm.me-2', { 'aria-hidden': 'true' }) : undefined,
      children,
    )
  }
}
