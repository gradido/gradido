// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { SettingsSwitch } from '@/components/settings/SettingsSwitch'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { session } from '@/data/Session'
import { subscribeNewsletter, unsubscribeNewsletter } from '@/graphql/account'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'

function newsletterText(on: boolean) {
  return on ? t('settings.newsletter.newsletterTrue') : t('settings.newsletter.newsletterFalse')
}

function transfersText(on: boolean) {
  return on ? t('settings.transfersInChat.on') : t('settings.transfersInChat.off')
}

/**
 * Settings > notifications: the information mails, and whether a transfer shows in the chat and
 * sends a mail, which a shop with many bookings switches off.
 */
export class Notifications implements m.ClassComponent {
  async #order(newsletterState: boolean) {
    const answer = newsletterState
      ? await request(subscribeNewsletter, {}, booleanAnswer('subscribeNewsletter'))
      : await request(unsubscribeNewsletter, {}, booleanAnswer('unsubscribeNewsletter'))
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    session.updateMember({ klickTipp: { newsletterState } })
    toastSuccess(newsletterText(newsletterState))
  }

  view() {
    const { member } = session.state
    const newsletter = member?.klickTipp?.newsletterState === true
    // never chosen is on
    const transfers = member?.transfersInChat !== false
    return m(
      SettingsSection,
      { title: t('settings.menu.notifications') },
      m(SettingsSwitch, {
        label: t('settings.newsletter.newsletter'),
        info: newsletterText(newsletter),
        checked: newsletter,
        onchange: (on) => this.#order(on),
      }),
      m(SettingsSwitch, {
        label: t('settings.transfersInChat.title'),
        info: transfersText(transfers),
        checked: transfers,
        onchange: async (transfersInChat) => {
          if (await session.saveMember({ transfersInChat })) {
            toastSuccess(transfersText(transfersInChat))
          }
        },
        'data-test': 'settings-transfers-in-chat',
      }),
    )
  }
}
