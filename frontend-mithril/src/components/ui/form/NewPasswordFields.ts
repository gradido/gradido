// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import { t } from '@/i18n'
import type { newPasswordSchema } from '@/schema/Form'
import { PasswordField } from './PasswordField'

export type NewPasswordFieldsAttrs = { schema: ReturnType<typeof newPasswordSchema> }

/**
 * The password an account is given, typed twice: `newPassword` with every rule a password
 * keeps, and `newPasswordRepeat`, which has to say the same. The browser offers to make one
 * up, and puts no saved one in. `schema` is the entry of the form's own schema
 * (`newPasswordSchema`): field and form check with one and the same.
 */
export class NewPasswordFields implements m.ClassComponent<NewPasswordFieldsAttrs> {
  #typed = ''

  view({ attrs: { schema } }: m.CVnode<NewPasswordFieldsAttrs>) {
    const repeatLabel = t('form.passwordRepeat')
    const repeatSchema = v.pipe(
      v.string(),
      v.nonEmpty(() => t('form.validation.requiredField', { fieldName: repeatLabel })),
      // an empty field is told so above, and not this as well
      v.check(
        (repeated) => repeated === '' || repeated === this.#typed,
        t('site.signup.dont_match'),
      ),
    )
    return m(
      'div',
      m(
        '.row.mb-2',
        m(
          '.col',
          m(PasswordField<typeof schema>, {
            label: t('form.password'),
            name: 'newPassword',
            schema,
            autocomplete: 'new-password',
            oninput: (typed) => {
              this.#typed = typed
            },
          }),
        ),
      ),
      m(
        '.row.mb-2',
        m(
          '.col',
          m(PasswordField<typeof repeatSchema>, {
            label: repeatLabel,
            name: 'newPasswordRepeat',
            schema: repeatSchema,
            autocomplete: 'new-password',
          }),
        ),
      ),
    )
  }
}
