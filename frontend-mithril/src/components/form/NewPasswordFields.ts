// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import type { newPasswordSchema } from '@/data/Form.schema'
import { t } from '@/i18n'
import { PasswordField } from './PasswordField'

/**
 * The password an account is given, typed twice: `newPassword` with every rule a password
 * keeps, and `newPasswordRepeat`, which has to say the same. The browser offers to make one
 * up, and puts no saved one in. `schema` is the entry of the form's own schema
 * (`newPasswordSchema`): field and form check with one and the same.
 */
export class NewPasswordFields
  implements m.ClassComponent<{ schema: ReturnType<typeof newPasswordSchema> }>
{
  #typed = ''

  view({ attrs: { schema } }: m.CVnode<{ schema: ReturnType<typeof newPasswordSchema> }>) {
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
