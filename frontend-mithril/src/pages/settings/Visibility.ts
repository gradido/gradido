// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { SettingsSwitch } from '@/components/settings/SettingsSwitch'
import { toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { t } from '@/i18n'

/** Settings > visibility: whether the other members see the picture. */
export class Visibility implements m.ClassComponent {
  view() {
    return m(
      SettingsSection,
      { title: t('settings.menu.visibility') },
      m(SettingsSwitch, {
        label: t('settings.avatar.visibility'),
        info: t('settings.avatar.visibilityInfo'),
        checked: session.state.member?.avatarVisibleToMembers === true,
        onchange: async (avatarVisibleToMembers) => {
          if (await session.saveMember({ avatarVisibleToMembers })) {
            toastSuccess(
              avatarVisibleToMembers ? t('settings.avatar.enabled') : t('settings.avatar.disabled'),
            )
          }
        },
      }),
    )
  }
}
