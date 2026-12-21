// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { HomeScreenWay, hasHomeScreenWay } from '@/components/layout/HomeScreenWay'
import { t } from '@/i18n'
import { homeScreenHintClosed } from '@/store/homeScreenHint'

/**
 * How the wallet goes onto this device as an app (`HomeScreenWay`), under the sign-in form, until
 * it is closed. The old wallet draws the same, class for class (components/Auth/HomeScreenHint.tsx);
 * tests/login.spec.ts holds both to one picture.
 */
export class HomeScreenHint implements m.ClassComponent {
  // closed on this page even where the device cannot keep it (storage over its quota), as in the
  // old wallet
  #closed = false

  view() {
    return !this.#closed && hasHomeScreenWay() && homeScreenHintClosed.state !== 'closed'
      ? m(
          'aside.position-relative.border.rounded-3.p-3.pe-5.mt-4',
          { 'data-test': 'home-screen-hint', 'aria-label': t('homeScreen.title') },
          m('button.btn-close.position-absolute.top-0.end-0.m-3', {
            type: 'button',
            'aria-label': t('homeScreen.close'),
            onclick: () => {
              this.#closed = true
              homeScreenHintClosed.set('closed')
            },
          }),
          m('p.fw-bold.mb-1', t('homeScreen.title')),
          m(HomeScreenWay, { buttonClass: 'btn-outline-gradido' }),
        )
      : null
  }
}
