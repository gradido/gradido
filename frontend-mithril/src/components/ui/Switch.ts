// AI-GENERATED — not an architecture reference
import m from 'mithril'

export type SwitchAttrs = {
  checked: boolean
  /** its name for a screen reader: the words beside it are not tied to it */
  label: string
  disabled?: boolean
  /** Stands as it was put while the promise is open, and at `checked` again after it. */
  onchange: (checked: boolean) => Promise<unknown>
}

/** A switch that saves at once, locked while it does. */
export class Switch implements m.ClassComponent<SwitchAttrs> {
  #put?: boolean

  view({ attrs: { checked, label, disabled, onchange } }: m.CVnode<SwitchAttrs>) {
    return m(
      // no `.form-check`: that is for a box with its words beside it, and floats it to the left
      '.form-switch',
      m('input.form-check-input', {
        type: 'checkbox',
        role: 'switch',
        'aria-label': label,
        checked: this.#put ?? checked,
        // locked while it saves, and said so
        disabled: disabled || this.#put !== undefined,
        'aria-busy': this.#put === undefined ? undefined : 'true',
        onchange: async (event: Event & { target: HTMLInputElement }) => {
          if (this.#put !== undefined) {
            return
          }
          this.#put = event.target.checked
          await onchange(this.#put)
          this.#put = undefined
        },
      }),
    )
  }
}
