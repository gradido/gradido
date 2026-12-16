// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Legend } from '@/components/ui/Legend'
import { t } from '@/i18n'

/** Beside the support: what to write, and what the signs of the own requests say. */
export class SupportInfo implements m.ClassComponent<{ tab: string }> {
  view({ attrs: { tab } }: m.Vnode<{ tab: string }>) {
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
            [{ icon: 'bell-fill', variant: 'primary' }, t('support.legend.open')],
            [{ icon: 'question', variant: 'primary' }, t('support.legend.inProgress')],
            [{ icon: 'check', variant: 'success' }, t('support.legend.closed')],
            [{ icon: 'trash', variant: 'danger' }, t('support.legend.deleted')],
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
