// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Legend } from '@/components/ui/Legend'
import { SUPPORT_TICKET_SIGNS } from '@/data/Contribution.logic'
import { t } from '@/i18n'

export type SupportInfoAttrs = { tab: string }

/** Beside the support: what to write, and what the signs of the own requests say. */
export class SupportInfo implements m.ClassComponent<SupportInfoAttrs> {
  view({ attrs: { tab } }: m.Vnode<SupportInfoAttrs>) {
    if (tab === 'write') {
      return m(
        '.text-dark',
        m('h3', t('support.info.write.title')),
        t('support.info.write.text'),
        m('.my-3', m('b', t('support.info.write.answer'))),
      )
    }
    if (tab === 'my-requests') {
      return m(
        '.text-dark',
        m('h4.alert-heading', t('support.myRequests')),
        m('p', t('support.info.myRequests')),
        m(Legend, {
          rows: [
            [SUPPORT_TICKET_SIGNS.OPEN, t('support.legend.open')],
            [SUPPORT_TICKET_SIGNS.IN_PROGRESS, t('support.legend.inProgress')],
            [SUPPORT_TICKET_SIGNS.CLOSED, t('support.legend.closed')],
            [SUPPORT_TICKET_SIGNS.DELETED, t('support.legend.deleted')],
          ],
        }),
      )
    }
    if (tab === 'information') {
      // shortcut: the words for new requests switched off (`support.info.informationOff`) need
      // the community's switch, which the chat's beat brings (step 15); not known reads as on
      return m(
        '.text-dark',
        m('h4.alert-heading', t('info')),
        m('p', t('support.info.information')),
      )
    }
    return undefined
  }
}
