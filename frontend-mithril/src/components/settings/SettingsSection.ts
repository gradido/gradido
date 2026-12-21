// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import arrowLeft from '~icons/mdi/arrow-left'
import classes from './SettingsSection.module.css'

export type SettingsSectionAttrs = { title: string; class?: string }

/** The card of one section of the settings, on a phone with the way back to their list. */
export class SettingsSection implements m.ClassComponent<SettingsSectionAttrs> {
  view({ attrs: { title, class: more }, children }: m.CVnode<SettingsSectionAttrs>) {
    return m(
      '.card.bg-white.gradido-border-radius.appBoxShadow.p-4.mt--3',
      { class: more },
      // on the desk the settings menu beside the page has the way back
      m(
        m.route.Link,
        {
          href: '/settings',
          class: `d-lg-none ${classes.back}`,
          'data-test': 'back-to-settings',
        },
        icon(arrowLeft, { class: 'svg-icon' }),
        m('span.ms-2', t('navigation.back-to-settings')),
      ),
      m('.h2', title),
      m('.mt-4', children),
    )
  }
}
