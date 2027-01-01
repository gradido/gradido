import { DEFAULT_PAGINATION_PAGE_SIZE } from 'shared/browser'
import { collapseArrow } from '@/components/fragments/collapseArrow'
import './Transactions.css'
import m from 'mithril'
import * as v from 'valibot'
import { BookingRow } from '@/components/transactions/BookingRow'
import { DecayToNow } from '@/components/transactions/DecayInformation'
import { LinkSummaryRow } from '@/components/transactions/LinkSummaryRow'
import { Collapse } from '@/components/ui/Collapse'
import { icon } from '@/components/ui/icon'
import { Pagination } from '@/components/ui/Pagination'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { IconType, VariantIcon } from '@/components/ui/VariantIcon'
import { Resource } from '@/data/Resource'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { type BookingList, bookingListSchema } from '@/schema'
import x from '~icons/bi/x'

const uuidTextSchema = v.pipe(v.string(), v.uuid())

/**
 * The member the list is narrowed to, by the address: `?with=<gradidoID>&community=<uuid>`. An
 * address that names nobody, or not by a uuid, narrows nothing.
 */
export const counterpartyAddressSchema = v.fallback(
  v.pipe(
    v.object({ with: v.optional(uuidTextSchema), community: v.optional(uuidTextSchema) }),
    v.transform(({ with: gradidoID, community }) =>
      gradidoID ? { gradidoID, communityUuid: community } : undefined,
    ),
  ),
  undefined,
)

export type Counterparty = NonNullable<v.InferOutput<typeof counterpartyAddressSchema>>

export type TransactionsAttrs = { counterparty?: Counterparty }

// the query of GET /api/transactions, as the REST client types it
type BookingListQuery = NonNullable<Parameters<typeof restClient.api.transactions.get>[0]>['query']

/** The decay from the newest booking up to now, on top of the whole account's first page. */
class DecayRow implements m.ClassComponent<NonNullable<BookingList['decayToNow']>> {
  #open = false

  #toggle() {
    this.#open = !this.#open
  }

  view({ attrs: { decay, balance } }: m.Vnode<NonNullable<BookingList['decayToNow']>>) {
    return m(
      '.pointer.bg-white.app-box-shadow.gradido-border-radius.px-4.pt-2.test-list-group-item',
      m(
        '.transaction-slot-decay',
        {
          onclick: () => this.#toggle(),
        },
        m(
          '.row.text-color-gdd-yellow.align-items-center',
          m('.col-1', m(VariantIcon, { icon: IconType.dropletHalf, variant: 'gold' })),
          m('.col', t('decay.decay_since_last_transaction')),
          m(
            '.col-12.col-md-1.col-lg-1.text-end',
            collapseArrow(
              this.#open,
              () => this.#toggle(),
              t('decay.calculation_decay'),
              'decay-to-now',
            ),
          ),
        ),
        m(
          Collapse,
          { open: this.#open, id: 'decay-to-now', class: 'pb-4 pt-5' },
          m(DecayToNow, { decay, balance }),
        ),
      ),
    )
  }
}

/**
 * The member's bookings, a page at a time, the newest first; narrowed to one member, with a mark
 * that says so and leads back to all of them.
 */
export class Transactions implements m.ClassComponent<TransactionsAttrs> {
  #list: Resource<BookingList, BookingListQuery>
  #page: number
  constructor() {
    this.#list = new Resource((query: BookingListQuery) =>
      restRequest(
        (headers) => restClient.api.transactions.get({ headers, query }),
        bookingListSchema,
      ),
    )
    this.#page = 1
  }

  // another member's list begins at its first page
  onbeforeupdate({ attrs }: m.Vnode<TransactionsAttrs>, old: m.VnodeDOM<TransactionsAttrs>) {
    if (
      attrs.counterparty?.gradidoID !== old.attrs.counterparty?.gradidoID ||
      attrs.counterparty?.communityUuid !== old.attrs.counterparty?.communityUuid
    ) {
      this.#page = 1
    }
  }

  view({ attrs: { counterparty } }: m.Vnode<TransactionsAttrs>) {
    this.#list.ensureLoaded({
      currentPage: this.#page,
      pageSize: DEFAULT_PAGINATION_PAGE_SIZE,
      counterpartyGradidoId: counterparty?.gradidoID,
      counterpartyCommunityUuid: counterparty?.communityUuid,
    })
    return m('.transactions', [
      this.#counterpartyFilterView(this.#list.value, counterparty),
      m(Placeholder<BookingList>, {
        type: PlaceholderType.Row,
        waitFor: this.#list,
        content: (list) =>
          m(
            '.gdd-transaction-list',
            m(
              '.list-group',
              list.decayToNow && m(DecayRow, list.decayToNow),
              m(
                'div',
                { class: list.decayToNow ? 'mt-3' : '', 'data-test': 'transaction-rows' },
                list.openLinksAmount !== undefined &&
                  m(LinkSummaryRow, {
                    amount: list.openLinksAmount,
                    linkCount: list.linkCount,
                    openLinkCount: list.openLinkCount,
                    ondeleted: () => this.#list.askAnew(),
                  }),
                list.transactions.map((booking) => m(BookingRow, { key: booking.id, booking })),
              ),
            ),
            m(Pagination, {
              page: this.#page,
              pages: Math.ceil(list.count / DEFAULT_PAGINATION_PAGE_SIZE),
              onpage: (page: number) => {
                this.#page = page
                window.scrollTo(0, 0)
              },
            }),
            list.count === 0 &&
              m(
                '.mt-4.text-center',
                m(
                  'div',
                  counterparty
                    ? t('transaction.noneWithMember')
                    : t('transaction.nullTransactions'),
                ),
              ),
          ),
      }),
    ])
  }

  // the member's name from a booking with them, until one is here only that it is one member
  #counterpartyFilterView(answer?: BookingList, counterparty?: Counterparty) {
    if (!counterparty) {
      return
    }
    // TODO: use alias for counterparty instead of gradidoId, our alias are unique per community and look better as url parameter
    const alias = answer?.transactions[0]?.linkedUser.alias
    const count = answer?.count ?? 0
    return m(
      '.transactions-filter',
      { 'data-test': 'transactions-filter' },
      m(
        'span.transactions-filter-label',
        alias
          ? t('transaction.onlyWith', { n: count, name: alias }, count)
          : t('transaction.onlyWithSomeone'),
      ),
      m(
        m.route.Link,
        {
          href: '/transactions',
          class: 'transactions-filter-clear',
          'aria-label': t('transaction.allBookings'),
          title: t('transaction.allBookings'),
          'data-test': 'transactions-filter-clear',
        },
        icon(x),
      ),
    )
  }
}
