import m from 'mithril'
import * as v from 'valibot'
import { Form } from '@/components/form/Form'
import { NewPasswordFields } from '@/components/form/NewPasswordFields'
import { BusyButton } from '@/components/ui/BusyButton'
import { Message } from '@/components/ui/Message'
import { toastError } from '@/components/ui/Toasts'
import { queryOptInSchema, setPasswordSchema } from '@/data/Account.schema'
import { authWay } from '@/data/AuthWayAttrs'
import type { AuthWayAttrs } from '@/data/AuthWayAttrs.schema'
import { FORGOT_PASSWORD_LINK } from '@/data/const'
import { newPasswordSchema } from '@/data/Form.schema'
import { queryOptIn, setPassword } from '@/graphql/account'
import { request } from '@/graphql/client'
import { t } from '@/i18n'

const schema = v.object({ newPassword: newPasswordSchema })
// where a link that is of no use any more leads: to a new mail, which says why
export interface ResetPasswordAttrs extends AuthWayAttrs {
  optin: string
  checkEmailRoute?: boolean
}

/**
 * The page the link of a mail opens to set a password: a new one (`/reset-password/<code>`),
 * or the first of a new account (`/checkEmail/<code>`, which may carry the code of a link to
 * redeem and its community on to the sign-in).
 */
export class ResetPassword implements m.ClassComponent<ResetPasswordAttrs> {
  // what is said in the form's place once the password was sent
  #message?: m.Children
  // left before the server answered: what it says of the link is no longer this page's
  #left = false

  onremove() {
    this.#left = true
  }

  async oninit({ attrs: { optin } }: m.CVnode<ResetPasswordAttrs>) {
    // a link the server does not know any more is told so before a password is typed
    const known = await request(queryOptIn, { optIn: optin }, queryOptInSchema)
    if (!known.success && !this.#left) {
      toastError(known.error.message)
      m.route.set(FORGOT_PASSWORD_LINK)
    }
  }

  view({ attrs }: m.CVnode<ResetPasswordAttrs>) {
    const { checkEmailRoute } = attrs
    if (this.#message) {
      return m('div', this.#message)
    }
    return m(
      '.resetpwd-form',
      m('.pb-5', t('site.resetPassword.heading')),
      m(
        Form<typeof schema>,
        {
          role: 'form',
          schema,
          onsubmit: async ({ newPassword }) => {
            const answer = await request(
              setPassword,
              { code: attrs.optin, password: newPassword },
              setPasswordSchema,
            )
            if (answer.success) {
              const toLogin = authWay('/login', attrs)
              this.#message = m(Message, {
                headline: t('message.title'),
                subtitle: checkEmailRoute ? t('message.checkEmail') : t('message.reset'),
                buttonText: t('login'),
                // the link's code and its community go on to the sign-in, which redeems it
                linkTo: toLogin.href,
                linkToParams: toLogin.params,
              })
            } else {
              toastError(answer.error.message)
              this.#message = m(Message, {
                headline: t('message.errorTitle'),
                subtitle: answer.error.message,
                buttonText: t('settings.password.reset'),
                linkTo: FORGOT_PASSWORD_LINK,
              })
            }
          },
          submitBusyButton: m(
            BusyButton,
            { class: 'btn-gradido mt-4 px-0', 'data-test': 'submit-new-password-btn' },
            checkEmailRoute ? t('settings.password.set') : t('settings.password.change-password'),
          ),
        },
        m(NewPasswordFields),
      ),
    )
  }
}
