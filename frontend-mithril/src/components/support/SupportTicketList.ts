// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { repeatWhileVisible } from '@/browser/timer'
import { isPhone } from '@/browser/viewport'
import { PAGE_SIZE } from '@/components/contributions/ContributionList'
import { Pagination } from '@/components/ui/Pagination'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { type SupportTicketPage, supportTicketsSchema } from '@/schema'
import { SupportTicketRow } from './SupportTicketRow'

export type SupportTicketListAttrs = { page: number }

/**
 * The member's own support requests, as the server pages them, asked again in the poll's
 * beat; one thread open at a time.
 */
export class SupportTicketList implements m.ClassComponent<SupportTicketListAttrs> {
  // the page shown, by its number: another page asks anew
  #list = new Resource<SupportTicketPage>(({ currentPage }) =>
    restRequest(
      (headers) =>
        restClient.api['support-tickets'].get({
          headers,
          query: { currentPage: Number(currentPage), pageSize: PAGE_SIZE },
        }),
      supportTicketsSchema,
    ),
  )
  #open?: number
  #stopPolling?: () => void
  #page = 1

  oninit() {
    if (CONFIG.AUTO_POLL_INTERVAL) {
      this.#stopPolling = repeatWhileVisible(CONFIG.AUTO_POLL_INTERVAL, () => this.#load())
    }
  }

  onremove() {
    this.#stopPolling?.()
  }

  // the current page now, not an answer of minutes ago
  #load() {
    return this.#list.ensureLoaded(0, { currentPage: this.#page })
  }

  // After a write the list is read anew, and whoever waits for that is told once the newest read is
  // in: one that a later write overtook brought nothing.
  #waiting: (() => void)[] = []
  async #readAnew(onread?: () => void) {
    if (onread) {
      this.#waiting.push(onread)
    }
    if (await this.#list.askAnew()) {
      for (const tell of this.#waiting.splice(0)) {
        tell()
      }
    }
  }

  view({ attrs: { page } }: m.Vnode<SupportTicketListAttrs>) {
    this.#page = page
    this.#list.ensureLoaded(undefined, { currentPage: page })
    const answer = this.#list.value
    const pages = Math.ceil((answer?.count ?? 0) / PAGE_SIZE)
    return [
      // a list that could not be read is no empty list
      !answer
        ? m(Placeholder, { type: PlaceholderType.Row, waitFor: this.#list })
        : answer.tickets.length === 0
          ? m(
              '.page-text',
              { 'data-test': 'support-no-requests' },
              page === 1 ? t('support.noRequests') : t('contribution.noContributions.emptyPage'),
            )
          : m(
              '.support-ticket-list',
              answer.tickets.map((ticket) =>
                m(
                  '.mb-3',
                  { key: ticket.id, id: `supportTicket-${ticket.id}` },
                  m(SupportTicketRow, {
                    ticket,
                    open: this.#open === ticket.id,
                    ontoggle: () => {
                      this.#open = this.#open === ticket.id ? undefined : ticket.id
                    },
                    onchanged: (onread) => this.#readAnew(onread),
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
