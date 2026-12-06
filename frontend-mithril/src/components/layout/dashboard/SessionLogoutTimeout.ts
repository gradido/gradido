import m from 'mithril'
import { repeatWhileVisible } from '@/browser/timer'
import { BusyButton } from '@/components/ui/BusyButton'
import { Modal } from '@/components/ui/Modal'
import { toastErrorAfterReload } from '@/components/ui/Toasts'
import { WARNING_SECONDS } from '@/data/const'
import { verifyLoginSchema } from '@/data/Member.schema'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { verifyLogin } from '@/graphql/member'
import { t } from '@/i18n'

/**
 * The question before a session ends: the seconds left, "sign out" and "stay signed in". A click
 * beside it does not close it. Where nobody answers, the session ends with the seconds.
 * Where the device keeps the member signed in ("Angemeldet bleiben"), the end of the hour asks
 * nothing and signs nobody out: the wallet goes on with the long-lived sign-in. Asked at every
 * tick: another tab may sign in or out meanwhile.
 */
export class SessionLogoutTimeout implements m.ClassComponent {
  #stop?: () => void
  // whether the hour ran at the last tick: where it ends on the long-lived sign-in, the page is
  // drawn once, so what the hour alone shows goes with it (the GDT amount, BalanceCards)
  #hourRan = session.isTokenValid()

  oncreate() {
    this.#stop = repeatWhileVisible(1000, () => {
      const hourRuns = session.isTokenValid()
      if (hourRuns !== this.#hourRan) {
        this.#hourRan = hourRuns
        m.redraw()
      }
      const left = session.keepsSignedIn() ? Number.POSITIVE_INFINITY : session.secondsLeft()
      if (left === 0) {
        this.#stop?.()
        session.logout()
      }
      // the seconds pass outside of Mithril; drawn only while they are shown
      if (left <= WARNING_SECONDS) {
        m.redraw()
      }
    })
  }

  onremove() {
    this.#stop?.()
  }

  // verifyLogin's answer carries a fresh token, which `request` takes
  async #extend() {
    const answer = await request(verifyLogin, {}, verifyLoginSchema)
    if (!answer.success) {
      toastErrorAfterReload(t('error.session-renewal-failed'))
      session.logout()
    }
  }

  view() {
    const left = session.keepsSignedIn() ? Number.POSITIVE_INFINITY : session.secondsLeft()
    return m(
      '.session-logout-timeout',
      left > 0 && left <= WARNING_SECONDS
        ? m(
            Modal,
            {
              id: 'modalSessionTimeOut',
              class: 'bg-variant-danger',
              label: t('session.warningText'),
              noCloseBeside: true,
              onclose: () => undefined,
              footer: [
                m(
                  'button.btn.btn-md.btn-secondary',
                  { type: 'button', onclick: () => session.logout() },
                  t('navigation.logout'),
                ),
                m(
                  BusyButton,
                  { class: 'btn-md btn-gradido', onclick: () => this.#extend() },
                  t('session.extend'),
                ),
              ],
            },
            m(
              '.card',
              m(
                '.card-body',
                m(
                  'p.card-text',
                  m('.p-3.h2', t('session.warningText')),
                  m('.p-3', t('session.lightText')),
                  m(
                    '.p-3.h2.text-warning',
                    `${t('session.logoutIn')} `,
                    m('b', String(left).padStart(2, '0')),
                    ` ${t('time.seconds')}`,
                  ),
                ),
              ),
            ),
          )
        : undefined,
    )
  }
}
