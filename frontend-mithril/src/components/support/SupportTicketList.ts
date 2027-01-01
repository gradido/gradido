// AI-GENERATED — not an architecture reference

import CONFIG from '@frontend/config'
import m from 'mithril'
import { DEFAULT_PAGINATION_PAGE_SIZE } from 'shared/browser'
import { repeatWhileVisible } from '@/browser/timer'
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
  #list = new Resource(({ currentPage }: { currentPage: number }) =>
    restRequest(
      (headers) =>
        restClient.api['support-tickets'].get({
          headers,
          query: { currentPage, pageSize: DEFAULT_PAGINATION_PAGE_SIZE },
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
    return this.#list.ensureLoaded({ currentPage: this.#page }, 0)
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
    this.#list.ensureLoaded({ currentPage: page })
    const pages = Math.ceil((this.#list.value?.count ?? 0) / DEFAULT_PAGINATION_PAGE_SIZE)
    return [
      // a list that could not be read is no empty list
      m(Placeholder<SupportTicketPage>, {
        type: PlaceholderType.Row,
        waitFor: this.#list,
        content: (list) =>
          list.tickets.length === 0
            ? m(
                '.page-text',
                { 'data-test': 'support-no-requests' },
                page === 1 ? t('support.noRequests') : t('contribution.noContributions.emptyPage'),
              )
            : m(
                '.support-ticket-list',
                list.tickets.map((ticket) =>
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
      }),
      m(Pagination, {
        page,
        pages,
        onpage: (to: number) => m.route.set(`/support/my-requests/${to}`),
      }),
    ]
  }
}
