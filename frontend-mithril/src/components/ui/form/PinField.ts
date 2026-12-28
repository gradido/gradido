// AI-GENERATED — not an architecture reference
import { pinInputType } from '@frontend/utils/pinMasking'
import m from 'mithril'
import * as v from 'valibot'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import eye from '~icons/bi/eye'
import eyeSlash from '~icons/bi/eye-slash'
import { TypedField } from './Field'

export type PinFieldAttrs<TSchema extends v.GenericSchema<string, unknown>> = m.Attributes & {
  /** what a screen reader calls it */
  label: string
  /** the key of the value in what the form sends */
  name: string
  schema: TSchema
}

/**
 * The field of a thank-you card's PIN, under the rules of it. Hidden, with an eye that shows it:
 * nobody can ask for a forgotten PIN. No password field (`pinMasking.js` says why): the browser
 * would fill in the password of the account, and offer to save the PIN as one.
 */
export class PinField<TSchema extends v.GenericSchema<string, unknown>>
  extends TypedField<TSchema>
  implements m.ClassComponent<PinFieldAttrs<TSchema>>
{
  #shown = false

  view({ attrs: { label, schema, ...input } }: m.Vnode<PinFieldAttrs<TSchema>>) {
    this.check(schema)
    const rulesId = `${input.name}-rules`
    return [
      m('p.small', { id: rulesId }, t('thank-you-card.settings.pin-rules')),
      m(
        '.reveal-field',
        m('input.form-control.rounded-input', {
          autocomplete: 'off',
          inputmode: 'numeric',
          maxlength: 6,
          ...input,
          ...this.inputAttrs(schema, `${input.name}-input-field`, rulesId),
          type: pinInputType(this.#shown),
          // named whole, not by `PIN_MASK_CLASS`: PurgeCSS keeps only the names it finds here
          class: [this.stateClass, this.#shown ? '' : 'pin-masked'].join(' '),
          'aria-label': label,
        }),
        m(
          'button.btn.reveal-eye',
          {
            type: 'button',
            'aria-label': this.#shown
              ? t('thank-you-card.settings.pin-hide')
              : t('thank-you-card.settings.pin-show'),
            'data-test': 'thank-you-card-pin-eye',
            onclick: () => {
              this.#shown = !this.#shown
            },
          },
          icon(this.#shown ? eye : eyeSlash, { class: 'eye-icon' }),
        ),
      ),
    ]
  }
}
