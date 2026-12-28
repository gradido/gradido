import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import arrowDown from '~icons/mdi/arrow-down-thick'
import arrowUp from '~icons/mdi/arrow-up-thick'
import calculator from '~icons/mdi/calculator'
import qrcode from '~icons/mdi/qrcode'
import scan from '~icons/mdi/qrcode-scan'
import classes from './QuickTools.module.css'

export type QuickToolsAttrs = { place: 'navbar' | 'sidebar' }

/**
 * The four tools of somebody who runs a till, two by two: reading a code above, showing one
 * below. In the navbar on a phone, beside the heading on the desk; the open one says so
 * (`aria-current`), as the router's link did.
 */
export class QuickTools implements m.ClassComponent<QuickToolsAttrs> {
  // a code with an arrow: the member's own, held out (up) or to be paid into (down)
  #code(arrow: string, direction: 'in' | 'out') {
    return m(
      'span.quick-code-icon',
      { class: classes['quick-code-icon'] },
      icon(qrcode, { class: 'quick-code-icon-code' }),
      icon(arrow, { class: 'quick-code-icon-arrow', 'data-test': `quick-code-arrow-${direction}` }),
    )
  }

  view({ attrs: { place } }: m.Vnode<QuickToolsAttrs>) {
    const tool = (href: string, label: string, test: string, glyph: m.Children) =>
      m(
        m.route.Link,
        {
          href,
          'aria-label': label,
          'aria-current': m.route.get() === href ? 'page' : undefined,
          'data-test': `${place}-${test}`,
        },
        glyph,
      )
    return m(
      place === 'navbar' ? '.navbar-quick-row' : '.sidebar-quick-row',
      tool('/scan', t('navigation.scanner'), 'scanner', icon(scan)),
      tool('/calculator', t('navigation.calculator'), 'calculator', icon(calculator)),
      tool(
        '/my-thank-you-card',
        t('pageTitle.my-thank-you-card'),
        'my-thank-you-card',
        this.#code(arrowUp, 'out'),
      ),
      tool(
        '/my-gradido-card',
        t('pageTitle.my-gradido-card'),
        'my-gradido-card',
        this.#code(arrowDown, 'in'),
      ),
    )
  }
}
