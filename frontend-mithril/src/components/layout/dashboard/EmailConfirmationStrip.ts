import m from 'mithril'
import { toastError } from '@/components/ui/Toasts'
import { confirmationDeadline } from '@/data/Member.logic'
import { session } from '@/data/Session'
import { resendConfirmationEmail } from '@/graphql/account'
import { request } from '@/graphql/client'
import { d, t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import classes from './EmailConfirmationStrip.module.css'

export type EmailConfirmationStripAttrs = { class?: string }

/**
 * Inside the 24 hours after an account was made with an address not yet confirmed: a strip
 * where the page begins, with the mail sent again and the way to correct the address. Not on
 * the settings, where the address is. After the 24 hours the window of step 5 takes over. It
 * goes by itself as they pass.
 */
export class EmailConfirmationStrip implements m.ClassComponent<EmailConfirmationStripAttrs> {
  #sending = false
  #resent = false
  #gone?: ReturnType<typeof setTimeout>

  oncreate() {
    const { member } = session.state
    const deadline = member && confirmationDeadline(member)
    if (deadline && deadline.getTime() > Date.now()) {
      // the hours pass outside of Mithril
      this.#gone = setTimeout(m.redraw, deadline.getTime() - Date.now())
    }
  }

  onremove() {
    clearTimeout(this.#gone)
  }

  async #resend() {
    this.#sending = true
    const answer = await request(
      resendConfirmationEmail,
      {},
      booleanAnswer('resendConfirmationEmail'),
    )
    this.#sending = false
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

  view({ attrs }: m.Vnode<EmailConfirmationStripAttrs>) {
    const { member } = session.state
    const deadline = member && confirmationDeadline(member)
    if (!deadline || Date.now() > deadline.getTime() || m.route.get().startsWith('/settings')) {
      return null
    }
    return m(
      'section.email-confirmation-strip',
      {
        class: [classes['email-confirmation-strip'], attrs.class].join(' '),
        'aria-labelledby': 'email-confirmation-strip-title',
        'data-test': 'email-confirmation-strip',
      },
      m(
        '.email-confirmation-strip-text',
        m(
          'p#email-confirmation-strip-title.email-confirmation-strip-title',
          t('emailConfirmation.title'),
        ),
        m(
          'p.email-confirmation-strip-sentence',
          { 'data-test': 'email-confirmation-strip-sentence' },
          t('emailConfirmation.strip', { deadline: d(deadline, 'dateAndTime') }),
        ),
        // in the page before there is anything to say, or a screen reader may miss it
        m(
          'p.email-confirmation-strip-status',
          { role: 'status' },
          this.#resent
            ? m(
                'span',
                { 'data-test': 'email-confirmation-strip-resent' },
                t('emailConfirmation.resent'),
              )
            : undefined,
        ),
      ),
      m(
        '.email-confirmation-strip-actions',
        m(
          'button.email-confirmation-strip-action',
          {
            type: 'button',
            disabled: this.#sending,
            'data-test': 'email-confirmation-strip-resend',
            onclick: () => this.#resend(),
          },
          t('emailConfirmation.resend'),
        ),
        m(
          'button.email-confirmation-strip-action',
          {
            type: 'button',
            'data-test': 'email-confirmation-strip-change-address',
            onclick: () => m.route.set('/settings/account'),
          },
          t('emailConfirmation.changeAddress'),
        ),
      ),
    )
  }
}
