// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { icon } from '@/components/icon'
import { openInWallet } from '@/components/MemberWalletLink'
import { t } from '@/i18n'
import { adminStore } from '@/store/admin.store'
import matchingIcon from '~icons/tabler/heart-handshake'
import type { TicketWithMember } from './SupportTicketThread'

/**
 * Whether the member lets the support look at their matching with this request, and the way to it:
 * by the number of the request with their leave, and for an administrator without it as well. Only
 * while the request is open -- the leave ends with it --, and for a member on the map: there is
 * nothing to look at for anybody else.
 */
export class SupportMatchingLine implements ClassComponent<{ ticket: TicketWithMember }> {
  view({ attrs: { ticket } }: Vnode<{ ticket: TicketWithMember }>) {
    const { user, matchingVisible } = ticket
    if (!user.findableOnMap || !['OPEN', 'IN_PROGRESS'].includes(ticket.status)) {
      return null
    }
    const name = user.alias || user.firstName
    const administrator = adminStore.moderator?.role === 'ADMIN'
    return m(
      '.list-group-item.d-flex.flex-wrap.align-items-center.justify-content-between.column-gap-3.row-gap-2',
      { 'data-test': 'support-matching' },
      m(
        'span',
        matchingVisible
          ? t('support.matching.allowed', { name })
          : administrator
            ? t('support.matching.notAllowedAdmin', { name })
            : t('support.matching.notAllowed', { name }),
      ),
      matchingVisible || administrator
        ? m(
            'button.btn.btn-md.btn-outline-primary.text-nowrap',
            {
              type: 'button',
              onclick: () =>
                openInWallet(
                  administrator
                    ? `/matching/member/${encodeURIComponent(user.gradidoID)}`
                    : `/matching/support/${ticket.id}`,
                ),
            },
            icon(matchingIcon, { class: 'me-2' }),
            t('support.matching.view'),
          )
        : null,
    )
  }
}
