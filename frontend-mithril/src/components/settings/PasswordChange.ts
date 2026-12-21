// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { changePasswordResultSchema } from 'shared/browser'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { NewPasswordFields } from '@/components/ui/form/NewPasswordFields'
import { PasswordField } from '@/components/ui/form/PasswordField'
import { icon } from '@/components/ui/icon'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { newPasswordSchema, requiredFieldSchema } from '@/schema'
import pencil from '~icons/bi/pencil'
import xCircle from '~icons/bi/x-circle'
import classes from './PasswordChange.module.css'

/** "Passwort ändern": the old one and the new one twice, behind the button that opens them. */
export class PasswordChange implements m.ClassComponent {
  #open = false

  async #change(password: string, passwordNew: string) {
    // the device's long-lived sign-in ends with the old password: kept, it starts anew
    const kept = session.authTokenLite?.token
    const answer = await restRequest(
      (headers) =>
        restClient.api.password.post(
          { password, passwordNew, keepSignedIn: kept !== undefined },
          { headers },
        ),
      changePasswordResultSchema,
    )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    toastSuccess(t('message.reset'))
    this.#open = false
    if (kept) {
      session.replaceLiteToken(kept, answer.value.liteToken)
    }
  }

  #form() {
    const schema = v.object({
      password: requiredFieldSchema(t('form.password_old')),
      newPassword: newPasswordSchema(),
    })
    return m(
      Form<typeof schema>,
      {
        schema,
        onsubmit: ({ password, newPassword }) => this.#change(password, newPassword),
        submitBusyButton: m(
          BusyButton,
          { class: 'btn-success mt-4', 'data-test': 'submit-new-password-btn' },
          t('form.save'),
        ),
        submitPlaceClass: 'w-100 text-end',
      },
      m(
        '.mb-2',
        m(PasswordField<typeof schema.entries.password>, {
          label: t('form.password_old'),
          name: 'password',
          schema: schema.entries.password,
          autocomplete: 'current-password',
        }),
      ),
      m(NewPasswordFields, { schema: schema.entries.newPassword, replacing: true }),
    )
  }

  view() {
    return m(
      '#change_pwd.card.card-border-radius.card-background-gray.mt-5',
      m(
        '.card-body',
        m(
          'button.btn.btn-secondary.mb-4',
          {
            type: 'button',
            class: classes.opener,
            'aria-expanded': String(this.#open),
            'data-test': 'open-password-change-form',
            onclick: () => {
              this.#open = !this.#open
            },
          },
          m('span', t('settings.password.change-password')),
          icon(this.#open ? xCircle : pencil),
        ),
        this.#open ? this.#form() : undefined,
      ),
    )
  }
}
