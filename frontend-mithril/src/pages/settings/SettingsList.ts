// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { isPhone } from '@/browser/viewport'
import { SettingsMenu } from '@/components/layout/dashboard/SettingsMenu'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import arrowLeft from '~icons/mdi/arrow-left'
import { Account } from './Account'
import classes from './SettingsList.module.css'

/**
 * The settings without a section chosen: on a phone their list, on the desk, where the list
 * stands beside the page, the first of them.
 */
export class SettingsList implements m.ClassComponent {
  view() {
    return isPhone()
      ? m(
          '.card.bg-white.gradido-border-radius.appBoxShadow.py-4.px-0.mt--3',
          m(
            m.route.Link,
            {
              href: '/overview',
              class: `px-4 ${classes.back}`,
              'data-test': 'settings-back-to-account',
            },
            icon(arrowLeft, { class: 'svg-icon' }),
            m('span.ms-2', t('navigation.back-to-account')),
          ),
          m(SettingsMenu, { isPage: true }),
        )
      : m(Account)
  }
}
