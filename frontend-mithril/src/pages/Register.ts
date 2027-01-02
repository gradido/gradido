// AI-GENERATED — not an architecture reference

import CONFIG from '@frontend/config'
import m from 'mithril'
import { accountFields } from '@/components/fragments/accountFields'
import { AuthTriads } from '@/components/layout/auth/AuthTriads'
import { BusyButton } from '@/components/ui/BusyButton'
import { Form } from '@/components/ui/form/Form'
import { Message } from '@/components/ui/Message'
import { toastError } from '@/components/ui/Toasts'
import { authWay } from '@/data/AuthWayAttrs'
import { guarantorCodeState } from '@/data/Guarantor.logic'
import { projectBranding } from '@/data/Resource'
import { createUser } from '@/graphql/account'
import { request } from '@/graphql/client'
import { locale, t } from '@/i18n'
import { type AuthWayAttrs, accountFieldsSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

export type RegisterAttrs = AuthWayAttrs

/**
 * The registration: name, address and consent. Where a member vouches for the account (a
 * guarantor code in the address, while it runs) the guest chooses the password right here,
 * and the account can be used at once.
 */
export class Register implements m.ClassComponent<RegisterAttrs> {
  // sent: as the registration was made, vouched for or not -- a code that runs out meanwhile
  // does not change what was done
  #done?: 'vouched' | 'plain'
  // what the server said to the guarantor code: said beside the button, not in a toast
  #guarantorRefusal?: 'failed' | 'limit'

  view({ attrs }: m.CVnode<RegisterAttrs>) {
    // What the address carries, checked once (authWay): who showed Gradido (`/u/<name>`, "create
    // account") as a user name -- somebody's own input, read back --, a guarantor code, a project.
    const way = authWay('/login', attrs)
    const { referrer: referrerAlias, guarantor } = way.params
    // a project the server knows: it answered for it before the page was drawn (routes.ts,
    // `projectBanner`), with its banner or with null. One it does not know is none.
    const project = projectBranding.value ? way.params.project : undefined
    const guarantorState = guarantorCodeState(guarantor, Date.now())
    const vouched = guarantorState === 'active'
    if (this.#done) {
      return m(
        '#registerform',
        m(
          '.container',
          this.#done === 'vouched'
            ? m(Message, {
                headline: t('message.title'),
                subtitle: t('message.registerGuarantor'),
                buttonText: t('login'),
                linkTo: '/login',
              })
            : m(Message, { headline: t('message.title'), subtitle: t('message.register') }),
        ),
      )
    }
    const notice = (text: string, test: string, role?: string) =>
      m('p.alert.gradido-border-radius', { role, 'data-test': test }, text)
    // built anew with every draw: the sentences name the field in the language shown
    const schema = accountFieldsSchema()
    return m(
      '#registerform',
      m(
        '.container',
        m(AuthTriads),
        referrerAlias
          ? notice(t('site.signup.shownBy', { name: referrerAlias }), 'register-shown-by')
          : undefined,
        guarantorState === 'expired'
          ? notice(t('site.signup.guarantorExpired'), 'register-guarantor-expired')
          : undefined,
        m(
          Form<typeof schema>,
          {
            role: 'form',
            schema,
            onsubmit: async ({ firstname, lastname, email, newPassword }) => {
              this.#guarantorRefusal = undefined
              const answer = await request(
                createUser,
                {
                  firstName: firstname,
                  lastName: lastname,
                  email,
                  language: locale,
                  // a code no link has is none (authWay), nor its community
                  redeemCode: way.params.code ?? null,
                  redeemCodeCommunityUuid: way.params.codeCommunityUuid ?? null,
                  project,
                  referrerAlias: referrerAlias ?? null,
                  guarantorCode: vouched ? guarantor : null,
                  password: newPassword ?? null,
                },
                booleanAnswer('createUser'),
                { anonymous: true },
              )
              if (answer.success) {
                this.#done = vouched ? 'vouched' : 'plain'
              } else if (
                vouched &&
                answer.error.message.includes('Guarantor code invalid or expired')
              ) {
                this.#guarantorRefusal = 'failed'
              } else if (vouched && answer.error.message.includes('Vouching limit reached')) {
                this.#guarantorRefusal = 'limit'
              } else {
                toastError(`${t('error.unknown-error')} ${answer.error.message}`)
              }
            },
            submitBusyButton: m(BusyButton, { class: 'btn-gradido' }, t('signup')),
          },
          accountFields(
            schema,
            vouched
              ? referrerAlias
                ? t('site.signup.guarantorHint', { name: referrerAlias })
                : t('site.signup.guarantorHintAnonymous')
              : undefined,
          ),
          this.#guarantorRefusal === 'failed'
            ? notice(t('site.signup.guarantorFailed'), 'register-guarantor-failed', 'alert')
            : undefined,
          this.#guarantorRefusal === 'limit'
            ? notice(
                referrerAlias
                  ? t('site.signup.guarantorLimit', { name: referrerAlias })
                  : t('site.signup.guarantorLimitAnonymous'),
                'register-guarantor-limit',
                'alert',
              )
            : undefined,
        ),
        m(
          '.row',
          m('.col.mt-3', t('existingGradidoAccount', { communityName: CONFIG.COMMUNITY_NAME })),
        ),
        m('.row', m('.col.mt-1.auth-navbar', m(m.route.Link, way, t('signin')))),
      ),
    )
  }
}
