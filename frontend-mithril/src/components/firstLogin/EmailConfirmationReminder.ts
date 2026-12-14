// AI-GENERATED — not an architecture reference

import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { Modal } from '@/components/ui/Modal'
import { toastError } from '@/components/ui/Toasts'
import { resendConfirmationEmail } from '@/graphql/account'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'

/**
 * Past the 24 hours of an address not yet confirmed: the server has narrowed the account down,
 * and this window says why. It cannot be closed; the ways out are the mail sent again, the
 * address corrected in the settings, where the window does not stand, and the support.
 */
export class EmailConfirmationReminder implements m.ClassComponent {
  #resent = false

  async #resend() {
    const answer = await request(
      resendConfirmationEmail,
      {},
      booleanAnswer('resendConfirmationEmail'),
    )
    if (answer.success) {
      this.#resent = true
      return
    }
    // ⛔ One half of a contract: the backend's tests of `resendConfirmationEmail` hold the other.
    // Its sentence names a number of its configuration the wallet does not know.
    const { message } = answer.error
    toastError(
      message.includes('Email already sent') ? t('emailConfirmation.resendTooSoon') : message,
    )
  }

  view() {
    return m(
      Modal,
      {
        label: t('emailConfirmation.title'),
        centered: true,
        noCloseBeside: true,
        noCloseOnEscape: true,
        onclose: () => {
          // nothing asks for it: no head with its ×, neither Escape nor a click beside
        },
        'data-test': 'email-confirmation-reminder',
        footer: [
          m(
            'button.btn.btn-secondary',
            {
              type: 'button',
              'data-test': 'email-confirmation-change-address',
              onclick: () => m.route.set('/settings/account'),
            },
            t('emailConfirmation.changeAddress'),
          ),
          m(
            BusyButton,
            {
              class: 'btn-gradido',
              'data-test': 'email-confirmation-resend',
              onclick: () => this.#resend(),
            },
            t('emailConfirmation.resend'),
          ),
        ],
      },
      m('.text-center.px-2.pt-3', [
        m('p.h5.mb-3', t('emailConfirmation.title')),
        m('p.mb-2', t('emailConfirmation.mailSent')),
        m('p.mb-0', { 'data-test': 'email-confirmation-overdue' }, t('emailConfirmation.overdue')),
        this.#resent
          ? m(
              'p.small.text-success.mt-3.mb-0',
              { 'data-test': 'email-confirmation-resent' },
              t('emailConfirmation.resent'),
            )
          : null,
        m(
          'p.mt-3.mb-0',
          m(
            m.route.Link,
            { href: '/support/write', 'data-test': 'email-confirmation-support' },
            t('emailConfirmation.writeSupport'),
          ),
        ),
      ]),
    )
  }
}
