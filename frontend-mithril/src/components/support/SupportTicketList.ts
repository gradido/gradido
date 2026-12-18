// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { repeatWhileVisible } from '@/browser/timer'
import { isPhone } from '@/browser/viewport'
import { PAGE_SIZE } from '@/components/contributions/ContributionList'
import { Pagination } from '@/components/ui/Pagination'
import { request } from '@/graphql/client'
import { listSupportTickets } from '@/graphql/supportTickets'
import { t } from '@/i18n'
import { listSupportTicketsSchema, type SupportTicketPage } from '@/schema'
import { SupportTicketRow } from './SupportTicketRow'

export type SupportTicketListAttrs = { page: number }

/**
 * The member's own support requests, as the server pages them, asked again in the poll's
 * beat; one thread open at a time.
 */
export class SupportTicketList implements m.ClassComponent<SupportTicketListAttrs> {
  #answer?: SupportTicketPage
  #failed = false
  // the page shown: another one asks anew
  #asked?: number
  #question = 0
  #open?: number
  #stopPolling?: () => void
  #page = 1

  oninit() {
    if (CONFIG.AUTO_POLL_INTERVAL) {
      this.#stopPolling = repeatWhileVisible(CONFIG.AUTO_POLL_INTERVAL, () =>
        this.#load(true).then(() => m.redraw()),
      )
    }
  }

  onremove() {
    this.#stopPolling?.()
  }

  // the poll's question in the background: it draws once it is answered
  async #load(background = false) {
    if (this.#asked !== this.#page) {
      this.#asked = this.#page
      this.#answer = undefined
    }
    // the answer to the newest question only
    const question = ++this.#question
    const answer = await request(
      listSupportTickets,
      { currentPage: this.#page, pageSize: PAGE_SIZE },
      listSupportTicketsSchema,
      { background },
    )
    if (question !== this.#question) {
      return
    }
    // a failed turn keeps what is shown: the next asks again
    this.#failed = !answer.success
    if (answer.success) {
      this.#answer = answer.value.listSupportTickets
    }
  }

  view({ attrs: { page } }: m.Vnode<SupportTicketListAttrs>) {
    this.#page = page
    if (this.#asked !== page) {
      this.#load()
    }
    const answer = this.#answer
    const pages = Math.ceil((answer?.count ?? 0) / PAGE_SIZE)
    return [
      // a list that could not be read is no empty list; the next turn of the poll asks again
      !answer && this.#failed
        ? m('.page-text', { 'data-test': 'support-list-failed' }, t('support.failed'))
        : answer?.tickets.length === 0
          ? m(
              '.page-text',
              { 'data-test': 'support-no-requests' },
              page === 1 ? t('support.noRequests') : t('contribution.noContributions.emptyPage'),
            )
          : m(
              '.support-ticket-list',
              answer?.tickets.map((ticket) =>
                m(
                  '.mb-3',
                  { key: ticket.id, id: `supportTicket-${ticket.id}` },
                  m(SupportTicketRow, {
                    ticket,
                    open: this.#open === ticket.id,
                    ontoggle: () => {
                      this.#open = this.#open === ticket.id ? undefined : ticket.id
                    },
                    onchanged: () => this.#load(),
                  }),
                ),
              ),
            ),
      answer &&
        (pages > 1 || page > 1) &&
        m(Pagination, {
          class: 'mt-3 flex-wrap',
          page,
          pages: Math.max(pages, page),
          limit: isPhone() ? 3 : 5,
          onpage: (to: number) => m.route.set(`/support/my-requests/${to}`),
        }),
    ]
  }
}
