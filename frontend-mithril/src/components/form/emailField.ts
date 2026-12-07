// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { emailFieldSchema } from '@/data/Form.schema'
import { t } from '@/i18n'
import { Field } from './Field'

/** The field `email` of a form: an address, checked by `emailFieldSchema`. */
export function emailField() {
  return m(Field<ReturnType<typeof emailFieldSchema>>, {
    label: t('form.email'),
    name: 'email',
    schema: emailFieldSchema(),
    type: 'email',
    placeholder: t('form.email'),
    class: 'rounded-input',
    autocomplete: 'off',
    'data-test': 'input-email',
  })
}
