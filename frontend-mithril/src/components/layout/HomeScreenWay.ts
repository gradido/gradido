// AI-GENERATED — not an architecture reference
import { homeScreenHintWanted, inAppBrowser } from '@frontend/utils/homeScreenHint'
import { install, installOffered } from '@frontend/utils/installOffer'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import boxArrowUp from '~icons/bi/box-arrow-up'
import plusSquare from '~icons/bi/plus-square'

/** Whether there is a way to draw: this device can take the wallet as an app. */
export function hasHomeScreenWay() {
  return homeScreenHintWanted() || inAppBrowser() || installOffered()
}

// the icons are those Safari shows, as near as the wallet's set has them
function step(picture: string, words: string) {
  return m(
    'li.d-flex.align-items-start.gap-2.mb-2',
    icon(picture, { width: '1.5em', height: '1.5em', class: 'flex-shrink-0' }),
    m('span', words),
  )
}

export type HomeScreenWayAttrs = {
  /** of the button that installs: gold on a page, its outline beside another gold one */
  buttonClass: 'btn-gradido' | 'btn-outline-gradido'
}

/**
 * How the wallet goes onto a device as an app: on an iPhone or iPad the steps through Safari's
 * share menu; where the browser offers to install it (Chrome and Edge on Android and on the desk,
 * caught and redrawn in main.ts), a button for that offer; in the browser another app brings for
 * its links (Instagram, Facebook), the way to the real browser.
 */
export class HomeScreenWay implements m.ClassComponent<HomeScreenWayAttrs> {
  view({ attrs: { buttonClass } }: m.CVnode<HomeScreenWayAttrs>) {
    const iPhone = homeScreenHintWanted()
    if (inAppBrowser()) {
      // Safari on an iPhone or iPad; elsewhere the member's own browser, mostly Chrome
      return m('p.mb-0', iPhone ? t('homeScreen.openInSafari') : t('homeScreen.openInBrowser'))
    }
    if (iPhone) {
      return [
        m('p.mb-3', t('homeScreen.intro')),
        m(
          'ol.list-unstyled.mb-2',
          step(boxArrowUp, t('homeScreen.share')),
          step(plusSquare, t('homeScreen.add')),
        ),
        m('p.mb-0', t('homeScreen.after')),
      ]
    }
    return [
      m('p.mb-3', t('homeScreen.installIntro')),
      m(
        'button.btn',
        { type: 'button', class: buttonClass, onclick: install },
        t('homeScreen.install'),
      ),
    ]
  }
}
