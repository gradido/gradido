// AI-GENERATED — not an architecture reference
import { homeScreenHintWanted, inAppBrowser } from '@frontend/utils/homeScreenHint'
import { install, installOffered } from '@frontend/utils/installOffer'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import { homeScreenHintClosed } from '@/store/homeScreenHint'
import boxArrowUp from '~icons/bi/box-arrow-up'
import plusSquare from '~icons/bi/plus-square'

// the icons are those Safari shows, as near as the wallet's set has them
function step(picture: string, words: string) {
  return m(
    'li.d-flex.align-items-start.gap-2.mb-2',
    icon(picture, { width: '1.5em', height: '1.5em', class: 'flex-shrink-0' }),
    m('span', words),
  )
}

/**
 * How the wallet goes onto the home screen of an iPhone or iPad, under the sign-in form of a tab
 * (utils/homeScreenHint.js of the old wallet); where the browser offers to install it (Chrome and
 * Edge on Android and on the desk, utils/installOffer.js there, caught and redrawn in main.ts), a
 * button for that offer in the same place, closed with the same entry; in the browser another app
 * brings for its links (Instagram, Facebook), the way to the real browser. The old wallet draws the
 * same, class for class
 * (components/Auth/HomeScreenHint.tsx); tests/login.spec.ts holds both to one picture.
 */
export class HomeScreenHint implements m.ClassComponent {
  // closed on this page even where the device cannot keep it (storage over its quota), as in the
  // old wallet
  #closed = false

  view() {
    const iPhone = homeScreenHintWanted()
    const inApp = inAppBrowser()
    return !this.#closed &&
      (iPhone || inApp || installOffered()) &&
      homeScreenHintClosed.state !== 'closed'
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
          inApp
            ? // Safari on an iPhone or iPad; elsewhere the member's own browser, mostly Chrome
              m('p.mb-0', iPhone ? t('homeScreen.openInSafari') : t('homeScreen.openInBrowser'))
            : iPhone
              ? [
                  m('p.mb-3', t('homeScreen.intro')),
                  m(
                    'ol.list-unstyled.mb-2',
                    step(boxArrowUp, t('homeScreen.share')),
                    step(plusSquare, t('homeScreen.add')),
                  ),
                  m('p.mb-0', t('homeScreen.after')),
                ]
              : [
                  m('p.mb-3', t('homeScreen.installIntro')),
                  m(
                    'button.btn.btn-outline-gradido',
                    { type: 'button', onclick: install },
                    t('homeScreen.install'),
                  ),
                ],
        )
      : null
  }
}
