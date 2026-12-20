// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import { Field } from '@/components/ui/form/Field'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import { calculatorPrefs, calculatorPrefsSchema } from '@/store/calculator'

// A rate or a share, no sum of money: a separator is the decimal one, never one of thousands.
const typedNumberSchema = v.pipe(
  v.string(),
  v.transform((typed) => Number.parseFloat(typed.replace(',', '.'))),
)
const factorSchema = v.pipe(typedNumberSchema, calculatorPrefsSchema.entries.factor)
const currencySchema = v.pipe(v.string(), v.trim(), calculatorPrefsSchema.entries.currency)
const shareSchema = v.pipe(
  typedNumberSchema,
  // nothing typed is not 0 %
  v.number(() => t('calculator.share.label')),
)

/** Takes no minus and no more than 100, so that the field shows what counts. */
function withinShare(typed: string) {
  const share = typed.replaceAll('-', '')
  return v.parse(typedNumberSchema, share) > 100 ? '100' : share
}

export type CalculatorSettingsAttrs = {
  /** the share alone, behind the calculator's "%", or all the others */
  part: 'share' | 'settings'
  onclose: () => void
}

/** The windows that set the calculator up. What is typed counts at once, whatever closes them. */
export class CalculatorSettings implements m.ClassComponent<CalculatorSettingsAttrs> {
  // as the window opened: a field holds what is typed after
  readonly #opened = calculatorPrefs.forSignedInMember().state

  #set(changed: Partial<v.InferOutput<typeof calculatorPrefsSchema>>) {
    const prefs = calculatorPrefs.forSignedInMember()
    prefs.set({ ...prefs.state, ...changed })
  }

  #checkbox(name: 'showDankBar' | 'sound', label: string) {
    return m(
      '.form-check',
      m('input.form-check-input', {
        id: name,
        type: 'checkbox',
        checked: calculatorPrefs.forSignedInMember().state[name],
        onchange: (event: Event & { target: HTMLInputElement }) =>
          this.#set({ [name]: event.target.checked }),
      }),
      m('label.form-check-label', { for: name }, label),
    )
  }

  view({ attrs: { part, onclose } }: m.Vnode<CalculatorSettingsAttrs>) {
    return m(
      Modal,
      {
        title: part === 'share' ? t('calculator.gradido-share') : t('calculator.settings.title'),
        onclose,
        footer: m('button.btn.btn-primary', { type: 'button', onclick: onclose }, t('form.ok')),
      },
      part === 'share'
        ? m(Field<typeof shareSchema>, {
            label: t('calculator.share.label'),
            name: 'share',
            inputmode: 'numeric',
            schema: shareSchema,
            corrected: withinShare,
            defaultValue: String(this.#opened.percent),
            oninput: (percent) => percent !== undefined && this.#set({ percent }),
          })
        : [
            m(Field<typeof factorSchema>, {
              label: t('calculator.settings.purchasing-power'),
              name: 'factor',
              inputmode: 'decimal',
              schema: factorSchema,
              defaultValue: String(this.#opened.factor),
              oninput: (factor) => this.#set({ factor }),
            }),
            m(Field<typeof currencySchema>, {
              label: t('calculator.settings.currency'),
              name: 'currency',
              maxlength: 6,
              schema: currencySchema,
              defaultValue: this.#opened.currency,
              oninput: (currency) => this.#set({ currency }),
            }),
            this.#checkbox('showDankBar', t('calculator.settings.show-dankbar')),
            this.#checkbox('sound', t('calculator.settings.sound')),
          ],
    )
  }
}
