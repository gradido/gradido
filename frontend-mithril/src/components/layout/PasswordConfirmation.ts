// AI-GENERATED — not an architecture reference
import m from 'mithril'
import * as v from 'valibot'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { PasswordField } from '@/components/ui/form/PasswordField'
import { Modal } from '@/components/ui/Modal'
import { toastError } from '@/components/ui/Toasts'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { backendMemberSchema, requiredFieldSchema } from '@/schema'
import { passwordConfirmation } from '@/store/passwordConfirmation'

/**
 * "Bitte bestätige mit Deinem Passwort" (`passwordConfirmation`): the password signs the member in
 * again, and `restRequest` takes the token of the new hour from the answer. Mounted once, by main.ts:
 * it opens over any page, and before the first one is drawn.
 */
export class PasswordConfirmation implements m.ClassComponent {
  #refused = false

  async #confirm(password: string) {
    this.#refused = false
    const own = await restRequest(
      (headers) => restClient.api['verify-login'].post(undefined, { headers }),
      v.object({ email: v.string() }),
    )
    if (!own.success) {
      return toastError(own.error.message)
    }
    const { email } = own.value
    const signedIn = await restRequest(
      (headers) => restClient.api.login.post({ email, password }, { headers }),
      backendMemberSchema,
      { anonymous: true },
    )
    if (signedIn.success) {
      passwordConfirmation.settle(true)
    } else if (signedIn.error.message.includes('No user with this credentials')) {
      this.#refused = true
    } else {
      toastError(signedIn.error.message)
    }
  }

  view() {
    if (!passwordConfirmation.isOpen()) {
      this.#refused = false
      return null
    }
    const schema = v.object({ password: requiredFieldSchema(t('form.password')) })
    const close = () => passwordConfirmation.settle(false)
    return m(
      Modal,
      {
        id: 'modalPasswordConfirmation',
        title: t('lite.confirm-title'),
        headerClose: false,
        noCloseBeside: true,
        onclose: close,
      },
      m(
        Form<typeof schema>,
        {
          schema,
          onsubmit: ({ password }) => this.#confirm(password),
          submitBusyButton: m(BusyButton, { class: 'btn-gradido' }, t('lite.confirm')),
          // as high as the button beside it
          submitPlaceClass: 'd-flex',
          oncancel: close,
          buttonRowClass: 'justify-content-end gap-2 mt-3',
          'data-test': 'password-confirmation',
        },
        m('p', t('lite.confirm-text')),
        m(PasswordField<typeof schema.entries.password>, {
          label: t('form.password'),
          name: 'password',
          schema: schema.entries.password,
          autocomplete: 'current-password',
        }),
        this.#refused ? m('p.text-danger', { role: 'alert' }, t('lite.wrong-password')) : undefined,
      ),
    )
  }
}
