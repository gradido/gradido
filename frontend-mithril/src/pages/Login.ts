// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import * as v from 'valibot'
import { emailField } from '@/components/form/emailField'
import { Form } from '@/components/form/Form'
import { PasswordField } from '@/components/form/PasswordField'
import { AuthTriads } from '@/components/layout/auth/AuthTriads'
import { HomeScreenHint } from '@/components/layout/auth/HomeScreenHint'
import { BusyButton } from '@/components/ui/BusyButton'
import { Message } from '@/components/ui/Message'
import { toastError } from '@/components/ui/Toasts'
import { authWay } from '@/data/AuthWayAttrs'
import type { AuthWayAttrs } from '@/data/AuthWayAttrs.schema'
import { emailFieldSchema, requiredFieldSchema } from '@/data/Form.schema'
import { memberSchema } from '@/data/Member.schema'
import { session } from '@/data/Session'
import { authenticateHumhubAutoLogin } from '@/graphql/account'
import { request } from '@/graphql/client'
import { login as loginDocument } from '@/graphql/member'
import { t } from '@/i18n'
import { projectBranding } from '@/store/Resource'
import { redirectPath } from '@/store/TabStore'

// ⛔ One half of a contract with the backend, which cannot be imported here: what `login`
// (UserResolver) throws for an account that cannot sign in yet. Held on this side by
// tests/login.spec.ts, on the other by UserResolver.test.ts; the pair moves together.
const NO_PASSWORD_YET = {
  'The Users email is not validate yet': () => t('message.activateEmail'),
  'The User has not set a password yet': () => t('message.unsetPassword'),
}

export type LoginAttrs = AuthWayAttrs

/** The sign-in: address and password, and on to the page that was asked for. */
export class Login implements m.ClassComponent<LoginAttrs> {
  // why this account cannot sign in yet: said in the form's place, with the way to a password,
  // in the language shown
  #noPasswordYet?: () => string
  // "Angemeldet bleiben": empty until the member ticks it (Session.keepSignedIn)
  #keepSignedIn = false

  async #signIn(email: string, password: string, attrs: LoginAttrs) {
    // A project the server knows: it answered for it, before the page was drawn (routes.ts,
    // `projectBanner`) -- with its banner, or with null where it has none. One it does not know
    // has no answer: no project, and the way goes on into the wallet.
    const project = projectBranding.value ? attrs.project : undefined
    const answer = await request(
      loginDocument,
      { email, password, project },
      v.object({ login: memberSchema }),
      { anonymous: true },
    )
    if (!answer.success) {
      const { message } = answer.error
      const noPasswordYet = Object.entries(NO_PASSWORD_YET).find(([said]) => message.includes(said))
      if (noPasswordYet) {
        this.#noPasswordYet = noPasswordYet[1]
        toastError(t('error.no-account'))
      } else if (message.includes('No user with this credentials')) {
        toastError(t('error.no-user'))
      } else {
        toastError(`${t('error.unknown-error')} ${message}`)
      }
      return
    }
    await session.login(answer.value.login)
    await session.keepSignedIn(this.#keepSignedIn)
    // Released before the page changes under it: the home-screen app of an iPhone kept
    // offering the saved password after every later tap.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    // The way back is taken once: left in place, the next sign-in in this tab would lead to the
    // same address again.
    const back = redirectPath.state ?? '/overview'
    redirectPath.set(null)
    if (project) {
      const forwardHumhubLink = await request(
        authenticateHumhubAutoLogin,
        { project },
        v.object({ authenticateHumhubAutoLogin: v.string() }),
      )
      if (forwardHumhubLink.success) {
        location.href = forwardHumhubLink.value.authenticateHumhubAutoLogin
        return
      }
      // signed in all the same: into the wallet, not left on a sign-in that cannot be repeated
      toastError(`${t('error.unknown-error')} ${forwardHumhubLink.error.message}`)
      m.route.set(back)
      return
    }
    // the link's code alone: the redeem page has no use for why the way came. A code no link has
    // is none (authWay): on to the page asked for.
    const toRedeem = authWay('/redeem', {
      code: attrs.code,
      codeCommunityUuid: attrs.codeCommunityUuid,
    })
    if (toRedeem.params.code) {
      m.route.set(toRedeem.href, toRedeem.params)
    } else {
      m.route.set(back)
    }
  }

  view({ attrs }: m.CVnode<LoginAttrs>) {
    if (this.#noPasswordYet) {
      return m(
        '.login-form',
        m(
          '.container',
          m(Message, {
            headline: t('message.errorTitle'),
            subtitle: this.#noPasswordYet(),
            buttonText: t('settings.password.reset'),
            linkTo: '/forgot-password',
          }),
        ),
      )
    }
    // built anew with every draw: the sentences name the field in the language shown
    const schema = v.object({
      email: emailFieldSchema(t('form.email')),
      password: requiredFieldSchema(t('form.password')),
    })
    return m(
      '.login-form',
      m(
        '.container',
        m(AuthTriads),
        m(
          Form<typeof schema>,
          {
            // a row, for the button: half the form wide on the desk
            class: 'row',
            schema,
            onsubmit: ({ email, password }) => this.#signIn(email, password, attrs),
            submitBusyButton: m(BusyButton, { class: 'btn-gradido w-100 fs-7' }, t('login')),
            submitPlaceClass: 'col-12 col-lg-6',
          },
          m(
            '.col-12',
            m(
              '.row',
              m('.col-sm-12.col-md-12.col-lg-6', emailField(schema.entries.email)),
              m(
                '.col-sm-12.col-md-12.col-lg-6',
                m(PasswordField<typeof schema.entries.password>, {
                  label: t('form.password'),
                  name: 'password',
                  schema: schema.entries.password,
                }),
              ),
            ),
            m(
              '.row',
              m(
                // on the desk the box stands right above the button: as much room to it as from
                // the button to the line below (mt-3), on the phone as before (Bernd, 05.12.2026);
                // a little room below the fields, and in from both ends as far as the text in a
                // field (under-rounded-input, gradido-template.scss; Bernd, 06.12.2026)
                '.col.d-flex.justify-content-between.flex-wrap.gap-2.mt-2.mb-4.mb-lg-3.under-rounded-input',
                m(
                  '.form-check',
                  m('input.form-check-input#keepSignedIn', {
                    type: 'checkbox',
                    checked: this.#keepSignedIn,
                    onchange: (event: Event & { target: HTMLInputElement }) => {
                      this.#keepSignedIn = event.target.checked
                    },
                  }),
                  m('label.form-check-label', { for: 'keepSignedIn' }, t('lite.keep-signed-in')),
                ),
                m(
                  m.route.Link,
                  { href: '/forgot-password', 'data-test': 'forgot-password-link' },
                  t('settings.password.forgot_pwd'),
                ),
              ),
            ),
          ),
        ),
        m(
          '.row',
          m('.col.mt-3', t('missingGradidoAccount', { communityName: CONFIG.COMMUNITY_NAME })),
        ),
        m(
          '.row',
          m('.col.mt-1.auth-navbar', m(m.route.Link, authWay('/register', attrs), t('signup'))),
        ),
        // on an iPhone or iPad in a tab: the way onto the home screen (Bernd, 05.12.2026)
        m(HomeScreenHint),
      ),
    )
  }
}
