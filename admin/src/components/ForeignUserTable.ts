// AI-GENERATED — not an architecture reference
import '@/components/Tables/SearchUserTable.css'
import m, { type Children, type ClassComponent, type Vnode } from 'mithril'
import '@/components/bootstrap/table.css'
import { MemberWalletLink } from '@/components/MemberWalletLink'
import type { ForeignUser } from '@/data/ForeignUser.schema'
import { d, t } from '@/i18n'

interface Attrs {
  users: ForeignUser[]
  /** every member a card, as on a phone */
  cards: boolean
}

// a community this server does not know any more still has its number
const community = (user: ForeignUser) => user.communityName ?? user.communityUuid

const username = (user: ForeignUser) => [
  user.alias,
  ' ',
  m(MemberWalletLink, { member: user, name: user.alias }),
  user.deletedAt ? m('span.badge.text-bg-danger', t('deleted')) : null,
]

/**
 * The members of other communities, in the look of SearchUserTable. A row does not open: what an
 * open one offers -- creations, the address, the role, deleting -- is done in their own community.
 */
export class ForeignUserTable implements ClassComponent<Attrs> {
  private card(user: ForeignUser) {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ')
    return m('.member-card', [
      name
        ? [m('.fw-semibold.text-break', name), m('small.text-break', username(user))]
        : m('.fw-semibold.text-break', username(user)),
      m('.text-break', community(user)),
      m(
        '.small.text-body-secondary',
        `${t('userSearch.knownSince')} ${d(new Date(user.createdAt))}`,
      ),
    ])
  }

  view({ attrs: { users, cards } }: Vnode<Attrs>) {
    const heads = cards
      ? ['']
      : [
          t('userSearch.community'),
          t('firstname'),
          t('lastname'),
          t('username'),
          t('userSearch.knownSince'),
        ]
    const cells = (user: ForeignUser): Children[] =>
      cards
        ? [this.card(user)]
        : [
            community(user),
            user.firstName,
            user.lastName,
            username(user),
            d(new Date(user.createdAt), 'long'),
          ]
    return m(
      '.search-user-table',
      m('table.table.b-table.caption-top.b-table-stacked-lg.table-striped', [
        m(
          'thead',
          m(
            'tr',
            heads.map((head) => m('th', { scope: 'col' }, head)),
          ),
        ),
        m(
          'tbody',
          users.map((user) =>
            m(
              'tr',
              { key: user.userId },
              cells(user).map((cell) => m('td.text-break', cell)),
            ),
          ),
        ),
      ]),
    )
  }
}
