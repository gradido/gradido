// AI-GENERATED — not an architecture reference
import m from 'mithril'
import type { Result } from 'shared/browser'
import * as v from 'valibot'
import { repeatWhileVisible } from '@/browser/timer'
import { BusyButton } from '@/components/ui/BusyButton'
import { Field } from '@/components/ui/form/Field'
import { Form } from '@/components/ui/form/Form'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { accountSettings } from '@/data/Resource'
import { cancelEmailChange, requestEmailChange, resendEmailChange } from '@/graphql/account'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import {
  type AccountSettings,
  emailFieldSchema,
  requestEmailChangeSchema,
  requiredFieldSchema,
  resendEmailChangeSchema,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

// ⛔ What the server (EmailChangeResolver) refuses a new address with, as far as a member can
// bring it about: said in their language. Anything else is shown as it came.
const REFUSALS = {
  'Password is invalid': () => t('settings.email.error-password'),
  'already in use': () => t('settings.email.error-taken'),
  'already sent less than': () => t('settings.email.error-wait'),
  'already the email address': () => t('settings.email.error-same'),
  'Invalid email address': () => t('settings.email.error-invalid'),
}

/**
 * The address the account is signed in with. A new one takes effect with the link mailed to it,
 * the old one stays in force until then; the password is asked for it, as an open session on
 * somebody else's phone must not be enough to take the account away.
 */
export class EmailChange implements m.ClassComponent {
  #editing = false
  #stopClock?: () => void

  oncreate() {
    // the minutes until the link may be mailed again
    this.#stopClock = repeatWhileVisible(30_000, () => m.redraw())
  }

  onremove() {
    this.#stopClock?.()
  }

  /** Takes the answer to a step of the change: what is so now, then that it is done, or why not. */
  async #done<T>(answer: Result<T>, text: (value: T) => string) {
    if (!answer.success) {
      const { message } = answer.error
      const refusal = Object.entries(REFUSALS).find(([said]) => message.includes(said))
      return toastError(refusal ? refusal[1]() : message)
    }
    await accountSettings.askAnew()
    this.#editing = false
    toastSuccess(text(answer.value))
  }

  #pending({ email, resendAllowedAt }: NonNullable<AccountSettings['pendingEmailChange']>) {
    const minutes = Math.ceil((resendAllowedAt.getTime() - Date.now()) / 60_000)
    return m(
      '.alert.gradido-border-radius.mt-2.text-danger',
      { 'data-test': 'email-pending' },
      m('p.mb-2', t('settings.email.pending', { email })),
      m(
        '.d-flex.flex-wrap.gap-2',
        m(
          BusyButton,
          {
            class: 'btn-sm btn-outline-secondary',
            disabled: minutes > 0,
            'data-test': 'email-resend',
            onclick: async () =>
              this.#done(
                await request(resendEmailChange, {}, resendEmailChangeSchema),
                ({ resendEmailChange: mailed }) =>
                  t('settings.email.sent', { email: mailed.email }),
              ),
          },
          minutes > 0 ? t('settings.email.resend-wait', { minutes }) : t('settings.email.resend'),
        ),
        m(
          BusyButton,
          {
            class: 'btn-sm btn-outline-danger',
            'data-test': 'email-cancel',
            onclick: async () =>
              this.#done(
                await request(cancelEmailChange, {}, booleanAnswer('cancelEmailChange')),
                () => t('settings.email.cancelled'),
              ),
          },
          t('settings.email.cancel'),
        ),
      ),
    )
  }

  #form() {
    const schema = v.object({
      email: emailFieldSchema(),
      password: requiredFieldSchema(t('settings.email.password')),
    })
    return m(
      Form<typeof schema>,
      {
        schema,
        onsubmit: async (values) =>
          this.#done(
            await request(requestEmailChange, values, requestEmailChangeSchema),
            ({ requestEmailChange: mailed }) => t('settings.email.sent', { email: mailed.email }),
          ),
        submitBusyButton: m(
          BusyButton,
          { class: 'btn-gradido', 'data-test': 'email-submit' },
          t('settings.email.send'),
        ),
        oncancel: () => {
          this.#editing = false
        },
        // the button that sends first
        buttonRowClass: 'flex-row-reverse flex-wrap-reverse justify-content-end gap-2',
        class: 'mt-2',
        'data-test': 'email-change-form',
      },
      m(Field<typeof schema.entries.email>, {
        label: t('settings.email.new'),
        name: 'email',
        id: 'email-new',
        schema: schema.entries.email,
        type: 'email',
        autocomplete: 'email',
        keptLines: 1,
      }),
      m(Field<typeof schema.entries.password>, {
        label: t('settings.email.password'),
        name: 'password',
        id: 'email-password',
        schema: schema.entries.password,
        type: 'password',
        autocomplete: 'current-password',
        keptLines: 1,
      }),
      m('small.form-text.text-body-secondary', t('settings.email.password-why')),
    )
  }

  view() {
    return m(
      '#user-email',
      m(Placeholder<AccountSettings>, {
        type: PlaceholderType.Block,
        height: '9rem',
        waitFor: accountSettings,
        content: (account) => [
          m('label.form-label.d-block', { for: 'email-current' }, t('form.email')),
          m('input.form-control#email-current', {
            value: account.email,
            readonly: true,
            'data-test': 'email-current',
          }),
          m('small.form-text.text-body-secondary', t('settings.emailInfo')),
          account.pendingEmailChange
            ? this.#pending(account.pendingEmailChange)
            : this.#editing
              ? this.#form()
              : m(
                  'div',
                  m(
                    'button.btn.btn-sm.btn-outline-secondary',
                    {
                      type: 'button',
                      'data-test': 'email-change-open',
                      onclick: () => {
                        this.#editing = true
                      },
                    },
                    t('settings.email.change'),
                  ),
                ),
        ],
      }),
    )
  }
}
