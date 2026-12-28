// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { Switch } from '@/components/ui/Switch'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { t } from '@/i18n'

/**
 * Settings > circles: an account in the community's HumHub, where it has one. The switch makes
 * it; taken away it is there, not here.
 */
export class Communities implements m.ClassComponent {
  view() {
    const joined = session.state.member?.humhubAllowed === true
    return m(
      SettingsSection,
      { title: t('settings.community') },
      m(
        '.row.mt-3',
        m('.col-12.col-md-6', m('.h3', t('Humhub.title'))),
        m(
          '.col-12.col-md-6.text-end',
          // a locked switch takes no click, what is around it does
          {
            // a body, not an expression: a handler that answers false takes the click back
            onclick: () => {
              if (joined) {
                toastError(t('settings.humhub.delete-disabled'))
              }
            },
          },
          m(Switch, {
            label: t('Humhub.title'),
            checked: joined,
            disabled: joined,
            onchange: async (humhubAllowed) => {
              if (await session.saveMember({ humhubAllowed })) {
                toastSuccess(t('settings.humhub.enabled'))
              }
            },
          }),
        ),
      ),
      m('.h4', t('Humhub.desc')),
    )
  }
}
