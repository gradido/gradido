import m from 'mithril'
import * as v from 'valibot'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import xCircle from '~icons/bi/x-circle'
import { FormField } from './Form'

export type FieldAttrs<TSchema extends v.GenericSchema<string, unknown>> = m.Attributes & {
  label: string
  /** the key of the value in what the form sends */
  name: string
  /** of the input, `<name>-input-field` where not set: for two fields of one name on a page */
  id?: string
  /** the rule of this field: `sendSchema.entries.amount`, so that it is the form's own */
  schema: TSchema
  /** what stands in the field at first; the field holds what is typed after */
  defaultValue?: string
  /**
   * for a page that reckons while the member types: the value where it fits the schema, and what
   * is typed -- which may fit later, where the schema changes (a new bound) without a key
   */
  oninput?: (value: v.InferOutput<TSchema> | undefined, typed: string) => void
  /** what is to stand in the field instead of what was typed, at every key */
  corrected?: (typed: string) => string
  /** words of more than a line: a `<textarea>` with its `rows` */
  textarea?: boolean
  /**
   * what else is wrong with a value that fits the schema, as only the server knows: it is taken.
   * Red at once: the server is asked only once the typing rests
   */
  refusal?: string
  /** the server has yet to say so: neither green nor red, and the form stays locked */
  pending?: boolean
  /** what stands in the place of that sentence while nothing is wrong: the name is free */
  status?: m.Children
  /** keeps the place of so many lines under the field: nothing moves as a sentence comes or goes */
  keptLines?: number
  /** a button at its end that empties it */
  clearable?: boolean
  /** says what is wrong also where the field was never left: the page was asked to go on */
  touched?: boolean
  /** a sentence under the input that tells what to enter, read with it */
  hint?: m.Children
  /** the label's classes instead of the form's: `small`, where the numbers are the big thing */
  labelClass?: string
  /** what stands around the input, under its label: the paperclip beside it (`withClip`) */
  around?: (control: m.Vnode) => m.Children
}

/**
 * What every field a member types into holds: what is typed, whether it was left, and what its
 * schema says of it. Green as soon as what was entered fits; red only once the field was left:
 * nobody is told off while typing. Nothing on an empty field that fits. The field draws itself
 * and hands its input `inputAttrs`.
 */
export abstract class TypedField<
  TSchema extends v.GenericSchema<string, unknown>,
> extends FormField {
  protected typed = ''
  #touched = false
  #parsed: v.SafeParseResult<TSchema> | undefined

  /** As of the last draw, or of the last key. */
  isValid() {
    return this.#parsed?.success ?? false
  }

  setTouched() {
    this.#touched = true
  }

  /** Checks what is typed: first thing in `view`. */
  protected check(schema: TSchema) {
    this.#parsed = v.safeParse(schema, this.typed)
    return this.#parsed
  }

  protected get state() {
    if (this.isValid()) {
      return this.typed === '' ? undefined : 'valid'
    }
    return this.#touched ? 'invalid' : undefined
  }

  /** The state as Bootstrap's class, named whole: PurgeCSS keeps only names it finds. */
  protected get stateClass() {
    return { valid: 'is-valid', invalid: 'is-invalid', none: '' }[this.state ?? 'none']
  }

  /** What makes an input this field's; `typed` hears every key, with its check. */
  protected inputAttrs(
    schema: TSchema,
    id: string,
    feedbackId: string,
    typed?: (parsed: v.SafeParseResult<TSchema>) => void,
    corrected = (value: string) => value,
  ) {
    return {
      id,
      value: this.typed,
      'aria-invalid': String(this.state === 'invalid'),
      'aria-describedby': feedbackId,
      oninput: (event: InputEvent & { target: HTMLInputElement }) => {
        this.typed = corrected(event.target.value)
        // at once: Enter may come before the next draw
        const parsed = this.check(schema)
        typed?.(parsed)
      },
      onblur: () => this.setTouched(),
    }
  }
}

/**
 * One field of a form: its label, its input and what is wrong with the value, in the markup
 * the styles are written for (what bootstrap-vue-next drew). It holds its value and checks it
 * itself (`TypedField`); red with the sentence of the first rule broken. Every other attribute
 * goes to the input (`type`, `placeholder`, …).
 *
 * An amount is a text field (`inputmode: 'decimal'` for the keys of a phone), read by its
 * schema. A `type: 'number'` field reads a comma by the browser and the language of the
 * machine, not of the wallet: Firefox refuses it, Chromium and Safari read `1,5` as 15 where
 * that language is English. And the point every browser gives out there groups thousands in
 * German (`1.555`). Where a field is `type: 'number'` all the same, it needs the `step` of its rule
 * (`step: '0.01'`): it cannot be read off the schema, and the browser checks a number input by
 * its step (1 where none is set) before the form sends -- 1.5 would fit the schema and never
 * reach `onsubmit`.
 */
export class Field<TSchema extends v.GenericSchema<string, unknown>>
  extends TypedField<TSchema>
  implements m.ClassComponent<FieldAttrs<TSchema>>
{
  #refusal?: string
  #pending?: boolean

  oninit({ attrs: { defaultValue } }: m.Vnode<FieldAttrs<TSchema>>) {
    this.typed = defaultValue ?? ''
  }

  isValid() {
    return super.isValid() && !this.#refusal && !this.#pending
  }

  protected get state() {
    if (super.isValid() && (this.#refusal || this.#pending)) {
      return this.#refusal ? 'invalid' : undefined
    }
    return super.state
  }

  view({
    attrs: {
      label,
      schema,
      oninput,
      corrected,
      textarea,
      refusal,
      pending,
      status,
      keptLines,
      clearable,
      around,
      hint,
      labelClass = 'form-label d-block',
      touched,
      'data-test': dataTest,
      ...input
    },
  }: m.Vnode<FieldAttrs<TSchema>>) {
    this.#refusal = refusal
    this.#pending = pending
    if (touched) {
      this.setTouched()
    }
    const parsed = this.check(schema)
    const state = this.state
    const id = input.id ?? `${input.name}-input-field`
    const feedbackId = `${input.id ?? input.name}-feedback`
    const hintId = `${input.id ?? input.name}-hint`
    const typed = (now: v.SafeParseResult<TSchema>) =>
      oninput?.(now.success ? now.output : undefined, this.typed)
    const control = m(textarea ? 'textarea.form-control' : 'input.form-control', {
      ...input,
      ...this.inputAttrs(schema, id, feedbackId, typed, corrected),
      class: [this.stateClass, input.class].join(' '),
      'aria-describedby': hint ? `${feedbackId} ${hintId}` : feedbackId,
      // the template's height of a field would override `rows`; as bootstrap-vue-next drew it
      style: textarea ? { height: 'auto', resize: 'none' } : undefined,
    })
    return m(
      'div',
      m(
        '.b-form-group',
        { role: 'group', 'data-test': dataTest },
        m('label', { for: id, class: labelClass }, label),
        clearable
          ? m(
              '.input-group',
              control,
              m(
                'button.btn.btn-md.btn-secondary',
                {
                  type: 'button',
                  'aria-label': t('form.clear'),
                  onclick: () => {
                    this.typed = ''
                    typed(this.check(schema))
                  },
                },
                icon(xCircle, { width: '17px', height: '17px' }),
              ),
            )
          : (around?.(control) ?? control),
        hint ? m('.form-text', { id: hintId }, hint) : undefined,
        m(
          '.invalid-feedback',
          {
            id: feedbackId,
            // Bootstrap shows it right behind an input that is invalid: not behind the button or what
            // stands around, nor before
            class:
              clearable || keptLines || (around && state === 'invalid') ? 'd-block' : undefined,
            style: keptLines ? { minHeight: `${keptLines * 1.5}em` } : undefined,
            'aria-live': status === undefined ? undefined : 'polite',
          },
          state === 'invalid' ? (parsed.issues?.[0].message ?? refusal) : status,
        ),
      ),
    )
  }
}
