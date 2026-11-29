// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { repeatWhileVisible } from '@/browser/timer'
import { Modal } from '@/components/ui/Modal'
import { toastErrorAfterReload } from '@/components/ui/Toasts'
import { verifyLoginSchema } from '@/data/Member.schema'
import { request } from '@/graphql/client'
import { verifyLogin } from '@/graphql/member'
import { t } from '@/i18n'
import { authToken } from '@/store/Session'

// how long before the session's end the member is asked
const WARNING_SECONDS = 75

type Attrs = { onlogout: () => void }

/**
 * The question before a session ends: the seconds left, "sign out" and "stay signed in". A click
 * beside it does not close it. Where nobody answers, the session ends with the seconds.
 */
export class SessionLogoutTimeout implements m.ClassComponent<Attrs> {
  #stop?: () => void

  #secondsLeft() {
    return Math.max(0, Math.floor(((authToken.state?.endsAt ?? 0) - Date.now()) / 1000))
  }

  oncreate({ attrs }: m.VnodeDOM<Attrs>) {
    this.#stop = repeatWhileVisible(1000, () => {
      const left = this.#secondsLeft()
      if (left === 0) {
        this.#stop?.()
        attrs.onlogout()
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
  async #extend(onlogout: () => void) {
    const answer = await request(verifyLogin, {}, verifyLoginSchema)
    if (!answer.success) {
      toastErrorAfterReload(t('error.session-renewal-failed'))
      onlogout()
    }
  }

  view({ attrs: { onlogout } }: m.Vnode<Attrs>) {
    const left = this.#secondsLeft()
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
                  { type: 'button', onclick: onlogout },
                  t('navigation.logout'),
                ),
                m(
                  'button.btn.btn-md.btn-gradido',
                  { type: 'button', onclick: () => this.#extend(onlogout) },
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
