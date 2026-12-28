import m from 'mithril'
import * as v from 'valibot'
import type { BusyButtonAttrs } from '@/components/ui/BusyButton'
import { t } from '@/i18n'

/**
 * What a form asks of a field it draws. A component that is one extends this: by that the
 * form finds it among what it draws (`instanceof`).
 */
export abstract class FormField {
  abstract isValid(): boolean
  abstract setTouched(): void
}

export type FromAttrs<TSchema extends v.GenericSchema> = m.Attributes & {
  /** The rule of the whole form: what is sent goes through it. */
  schema: TSchema
  /** Called with the values as `schema` gives them out. The form is locked while it runs. */
  onsubmit: (values: v.InferOutput<TSchema>) => unknown
  /**
   * The button that sends: `m(BusyButton, { class: 'btn-primary' }, t('form.send_now'))`. The form
   * draws it after the fields, and makes it the one that submits, locks and waits. `disabled` at
   * it locks it as well: what a field needs is still loading.
   */
  submitBusyButton: m.Vnode<BusyButtonAttrs, unknown>
  /**
   * Classes of the place the button stands in, where that is more than the button's own
   * width: `col-12 col-lg-6` in a form that is a `row`.
   */
  submitPlaceClass?: string
  /**
   * "Abbrechen", left of the button in a row of their own: what it does. Locked while the form
   * sends. Without it the button stands alone.
   */
  oncancel?: () => void
  /** the words of that button, "Abbrechen" where not set */
  cancel?: string
  /**
   * Classes of that row: one button at each end with `mt-4` where not set, `d-none` where nothing
   * can be sent.
   */
  buttonRowClass?: string
}

// What Mithril leaves at a vnode once it is drawn: `state` is a component's instance,
// `instance` what its view gave. Mithril's own types lack `instance` and call a child `any`,
// which would go through unchecked: here each is unknown until it is looked at.
type Drawn = { state?: unknown; children?: unknown; instance?: unknown }

type SubmitButtonAttrs = { button: m.Vnode<BusyButtonAttrs, unknown>; fit: () => boolean }

// Mithril draws in order: drawn after the fields, the button asks each as it was drawn just now.
class SubmitButton implements m.ClassComponent<SubmitButtonAttrs> {
  view({ attrs: { button, fit } }: m.Vnode<SubmitButtonAttrs>) {
    return { ...button, attrs: { ...button.attrs, disabled: !fit() || button.attrs.disabled } }
  }
}

/**
 * The `<form>` around its fields, with the button that sends it. The button is locked until
 * every field fits; a pointer that goes to it, or a finger on it, lets every field say what is wrong
 * with it, also one never entered. Sent by the button or by Enter: the values of the inputs,
 * by their `name`, go through `schema` to `onsubmit`, and the browser does not load the page
 * anew. Every other attribute goes to the form.
 *
 * Drawn as `m(Form<typeof sendSchema>, …)`: only so does `onsubmit` know its values.
 */
export class Form<const TSchema extends v.GenericSchema>
  implements m.ClassComponent<FromAttrs<TSchema>>
{
  // what the view gave last: the fields are found in it
  #drawn?: Drawn
  #sending = false
  // The place of the button, and whether the pointer was seen outside it since the form came.
  // A pointer resting where the button is drawn (the sign-in, under the button of the page
  // before) did not go to it: its enter tells nothing.
  #place?: Element
  #pointerCame = false
  #moved = (event: PointerEvent) => {
    this.#pointerCame ||= !(event.target instanceof Node && this.#place?.contains(event.target))
  }

  // The fields among what was drawn, also those another component drew.
  #fieldsIn(drawn: unknown): FormField[] {
    if (Array.isArray(drawn)) {
      return drawn.flatMap((child) => this.#fieldsIn(child))
    }
    if (typeof drawn !== 'object' || drawn === null) {
      return []
    }
    const vnode: Drawn = drawn
    return vnode.state instanceof FormField
      ? [vnode.state]
      : this.#fieldsIn(vnode.instance ?? vnode.children)
  }

  #fields() {
    return this.#fieldsIn(this.#drawn)
  }

  #fit() {
    return this.#fields().every((field) => field.isValid())
  }

  oncreate() {
    document.addEventListener('pointermove', this.#moved)
  }

  onremove() {
    document.removeEventListener('pointermove', this.#moved)
  }

  #touchAll() {
    for (const field of this.#fields()) {
      field.setTouched()
    }
  }

  view({
    attrs: {
      schema,
      onsubmit,
      submitBusyButton,
      submitPlaceClass,
      oncancel,
      cancel,
      buttonRowClass,
      ...form
    },
    children,
  }: m.Vnode<FromAttrs<TSchema>>) {
    // a locked button tells of no pointer: the span around it does
    const place = m(
      'span.d-inline-block',
      {
        class: submitPlaceClass,
        oncreate: ({ dom }: m.VnodeDOM) => {
          this.#place = dom
        },
        onpointerenter: () => this.#pointerCame && this.#touchAll(),
        onpointerdown: () => this.#touchAll(),
      },
      m(SubmitButton, {
        button: {
          ...submitBusyButton,
          attrs: { ...submitBusyButton.attrs, type: 'submit', busy: this.#sending },
        },
        fit: () => this.#fit(),
      }),
    )
    const drawn = m(
      'form',
      {
        ...form,
        onsubmit: async (event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault()
          this.#touchAll()
          // asked of the fields now: Enter may come before the next draw
          if (this.#sending || !this.#fit()) {
            return
          }
          // throws where the fields let through what the form's schema does not: the two
          // have run apart
          const values = v.parse(schema, Object.fromEntries(new FormData(event.currentTarget)))
          this.#sending = true
          try {
            await onsubmit(values)
          } finally {
            this.#sending = false
            // Mithril redraws after a handler's promise only where it is fulfilled: after a
            // throw the button would stay locked
            m.redraw()
          }
        },
      },
      children,
      oncancel
        ? m(
            '.d-flex',
            { class: buttonRowClass ?? 'justify-content-between mt-4' },
            m(
              'button.btn.btn-secondary',
              {
                type: 'button',
                'data-test': 'button-cancel',
                disabled: this.#sending,
                onclick: oncancel,
              },
              cancel ?? t('form.cancel'),
            ),
            place,
          )
        : place,
    )
    this.#drawn = drawn
    return drawn
  }
}
