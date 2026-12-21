// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { HomeScreenWay, hasHomeScreenWay } from '@/components/layout/HomeScreenWay'
import { LanguageSwitch } from '@/components/settings/LanguageSwitch'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { t } from '@/i18n'
import { theme } from '@/store/Theme'

/** Settings > appearance: the language, light or dark, and the wallet as an app of the device. */
export class Appearance implements m.ClassComponent {
  view() {
    const modes = {
      system: t('settings.theme.system'),
      light: t('settings.theme.light'),
      dark: t('settings.theme.dark'),
    }
    return m(
      SettingsSection,
      // the card clips, and the menu of the languages is longer than what is left of it
      { title: t('settings.menu.appearance'), class: 'overflow-visible' },
      m('.mb-2', t('language')),
      m(LanguageSwitch),
      m('hr'),
      m(
        '.mt-3',
        { role: 'radiogroup', 'aria-labelledby': 'theme-title' },
        m('.mb-2#theme-title', t('settings.theme.title')),
        (['system', 'light', 'dark'] as const).map((mode) => {
          const id = `theme-${mode}`
          return m(
            '.form-check',
            m('input.form-check-input', {
              id,
              type: 'radio',
              name: 'theme-mode',
              checked: mode === theme.state,
              onchange: () => theme.set(mode),
            }),
            m('label.form-check-label', { for: id }, modes[mode]),
          )
        }),
      ),
      m('.mt-2.text-muted.small', t('settings.theme.hint')),
      // also where the hint under the sign-in form was closed
      hasHomeScreenWay()
        ? m(
            'div',
            { 'data-test': 'settings-home-screen' },
            m('hr'),
            m('.mt-3.mb-2', t('homeScreen.title')),
            m(HomeScreenWay, { buttonClass: 'btn-gradido' }),
          )
        : undefined,
    )
  }
}
