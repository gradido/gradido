// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { SegmentedNav } from '@/components/layout/dashboard/SegmentedNav'
import { SupportForm } from '@/components/support/SupportForm'
import { SupportTicketList } from '@/components/support/SupportTicketList'
import { icon, writeIcon } from '@/components/ui/icon'
import { t } from '@/i18n'
import personSharp from '~icons/ion/person-sharp'
import information from '~icons/mdi/information'
import { Information } from './Information'

const SUPPORT_TABS = ['write', 'my-requests', 'information']

export type SupportAttrs = { tab: string; page?: string }

/** "Support": writing a request, the member's own requests, and the community's facts. */
export class Support implements m.ClassComponent<SupportAttrs> {
  view({ attrs: { tab, page } }: m.Vnode<SupportAttrs>) {
    if (!SUPPORT_TABS.includes(tab)) {
      m.route.set('/support/write', undefined, { replace: true })
      return null
    }
    return m(
      '.support-page',
      m(
        '.mt--3',
        m(SegmentedNav, {
          items: [
            { route: '/support/write', label: t('support.write'), icon: writeIcon() },
            {
              route: '/support/my-requests',
              label: t('support.myRequests'),
              icon: icon(personSharp, { class: 'svg-icon' }),
            },
            {
              route: '/support/information',
              label: t('info'),
              icon: icon(information, { class: 'svg-icon' }),
            },
          ],
        }),
        m(
          '.tab-content',
          tab === 'write'
            ? m(SupportForm, { key: tab })
            : tab === 'my-requests'
              ? m(SupportTicketList, { key: tab, page: Number(page) || 1 })
              : // the card pulls itself up by 1rem (`mt--3`) to stand under a page's title;
                // under the tabs it stands where the other two do
                m('.support-information.pt-3', { key: tab }, m(Information)),
        ),
      ),
    )
  }
}
