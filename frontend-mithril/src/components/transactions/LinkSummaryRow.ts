// AI-GENERATED — not an architecture reference

import { iconBadge } from '@/components/fragments/badges'
import { collapseArrow } from '@/components/fragments/collapseArrow'
import './LinkSummaryRow.css'
import m from 'mithril'
import { LIST_AVATAR_SIZE } from '@/components/member/MemberAvatar'
import { Collapse } from '@/components/ui/Collapse'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { IconType } from '@/components/ui/VariantIcon'
import { formatGddForView } from '@/components/ui/viewHelper'
import { Resource } from '@/data/Resource'
import { request } from '@/graphql/client'
import { listTransactionLinks } from '@/graphql/transactionLinks'
import { t } from '@/i18n'
import { type TransactionLink, transactionLinkListSchema } from '@/schema'
import { TransactionLinkRow } from './TransactionLinkRow'

const PAGE_SIZE = 5

export type LinkSummaryRowAttrs = {
  /** what the open links hold back, negative */
  amount: number
  /** the links not redeemed, expired ones included */
  linkCount: number
  openLinkCount: number
  /** a link was deleted: the booking list is to be asked for anew */
  ondeleted: () => void
}

/**
 * The sum of the member's open links, in the place of a booking. It opens on the links, five at
 * a time, each page asked for as it is wanted: they carry the codes, which the long-lived sign-in
 * reaches only after the password (backend LITE_RIGHTS).
 */
export class LinkSummaryRow implements m.ClassComponent<LinkSummaryRowAttrs> {
  #open = false
  #pages: Resource<TransactionLink[], number>[] = []

  #firstPage() {
    this.#pages = []
    this.#nextPage()
  }

  #nextPage() {
    this.#pages.push(
      new Resource((currentPage: number) =>
        request(
          listTransactionLinks,
          { currentPage, pageSize: PAGE_SIZE },
          transactionLinkListSchema,
        ),
      ),
    )
  }

  #toggle() {
    this.#open = !this.#open
    // from the server each time it opens: a link may have been redeemed in between
    if (this.#open) {
      this.#firstPage()
    }
  }

  view({ attrs }: m.Vnode<LinkSummaryRowAttrs>) {
    return m(
      '.pointer.mb-3.bg-white.app-box-shadow.gradido-border-radius.p-3.test-list-group-item',
      m(
        '.transaction-slot-link',
        m(
          '.row.align-items-center',
          { onclick: () => this.#toggle() },
          m(
            '.col-3.col-md-2.col-lg-2',
            iconBadge(IconType.link, {
              variant: 'gray-dark',
              badge: 'text-bg-light rounded-circle',
              size: `${LIST_AVATAR_SIZE}px`,
            }),
          ),
          m(
            '.col',
            m('div', t('gdd_per_link.links_sum')),
            m('.small', t('gdd_per_link.links_open', { n: attrs.openLinkCount })),
          ),
          m('.w-100.d-md-none'),
          m(
            '.col.offset-3.col-md-3.col-lg-3.offset-md-0',
            m('.fw-bold', formatGddForView(attrs.amount)),
          ),
          m(
            '.col-auto.d-flex.justify-content-end.align-items-center',
            collapseArrow(
              this.#open,
              () => this.#toggle(),
              t('gdd_per_link.links_sum'),
              'transaction-links',
            ),
          ),
        ),
        m(
          Collapse,
          { open: this.#open, id: 'transaction-links' },
          m('hr'),
          this.#pages.map((links, index) => {
            links.ensureLoaded(index + 1)
            return m(Placeholder<TransactionLink[]>, {
              type: PlaceholderType.Row,
              waitFor: links,
              content: (rows) =>
                rows.map((link) =>
                  m(TransactionLinkRow, {
                    key: link.id,
                    link,
                    ondeleted: () => {
                      this.#firstPage()
                      attrs.ondeleted()
                    },
                  }),
                ),
            })
          }),
          this.#moreButton(attrs.linkCount),
        ),
      ),
    )
  }

  // what is still to load, once every page asked for is here
  #moreButton(linkCount: number) {
    if (this.#pages.some((links) => links.value === undefined)) {
      return
    }
    const left = linkCount - this.#pages.reduce((sum, links) => sum + (links.value?.length ?? 0), 0)
    if (left <= 0) {
      return
    }
    return m(
      'button.btn.btn-outline-primary.w-100.rounded-5.mb-3',
      { type: 'button', onclick: () => this.#nextPage() },
      left > PAGE_SIZE ? t('link-load-more', { n: PAGE_SIZE }) : t('link-load', {}, left),
    )
  }
}
