// AI-GENERATED — not an architecture reference
import { useQuery } from '@vue/apollo-composable'
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { PaginatorRouteParamsPage } from '@/components/PaginatorRouteParamsPage'
import {
  SupportTicketListItem,
  type SupportTicketRow,
} from '@/components/Support/SupportTicketListItem'
import { pollChatNow } from '@/composables/useChatUpdates'
import CONFIG from '@/config'
import { PAGE_SIZE } from '@/constants'
import { listSupportTickets } from '@/graphql/supportTickets.graphql'

/**
 * "Meine Anfragen": the member's own requests, the newest first, a page at a time -- without
 * search and group filter (SUA-017). The list carries no threads; a row asks for its own when
 * it is opened.
 */
export const SupportTicketList = defineComponent({
  name: 'SupportTicketList',
  setup() {
    const route = useRoute()
    const { t } = useI18n()

    const currentPage = ref(Number(route.params.page) || 1)
    // The page in the address leads, also back in the browser's history.
    watch(
      () => route.params.page,
      (page) => {
        currentPage.value = Number(page) || 1
      },
    )
    const openTicketId = ref<number | null>(null)

    const { result, loading, error, refetch } = useQuery(
      listSupportTickets,
      () => ({ currentPage: currentPage.value, pageSize: PAGE_SIZE }),
      {
        fetchPolicy: 'cache-and-network',
        pollInterval: CONFIG.AUTO_POLL_INTERVAL || undefined,
        // Asked anew after a write, the list is read anew: Apollo would otherwise hand out the
        // answer of a question still on its way, which left before the write.
        context: { queryDeduplication: false },
      },
    )

    const count = computed<number>(() => result.value?.listSupportTickets.count ?? 0)
    const tickets = computed<SupportTicketRow[]>(
      () => result.value?.listSupportTickets.tickets ?? [],
    )

    // After a write the list is read anew, and whoever waits for that is told once the newest read
    // is in: one that a later write overtook brought nothing.
    const waiting: (() => void)[] = []
    let reads = 0
    const readAnew = (onRead?: () => void) => {
      if (onRead) {
        waiting.push(onRead)
      }
      const read = ++reads
      refetch()?.then(
        () => {
          if (read === reads) {
            for (const tell of waiting.splice(0)) {
              tell()
            }
          }
        },
        () => {
          // not read: the next turn of the poll asks again
        },
      )
    }

    const toggle = (id: number) => {
      openTicketId.value = openTicketId.value === id ? null : id
    }

    return () => (
      <>
        {/* A list that could not be read is no empty list; the next turn of the poll asks again. */}
        {error.value && tickets.value.length === 0 ? (
          <div class='page-text' data-test='support-list-failed'>
            {t('support.failed')}
          </div>
        ) : tickets.value.length === 0 && !loading.value ? (
          <div class='page-text' data-test='support-no-requests'>
            {currentPage.value === 1
              ? t('support.noRequests')
              : t('contribution.noContributions.emptyPage')}
          </div>
        ) : (
          <div class='support-ticket-list'>
            {tickets.value.map((ticket) => (
              <div key={ticket.id} id={`supportTicket-${ticket.id}`} class='mb-3'>
                <SupportTicketListItem
                  {...ticket}
                  messagesVisible={openTicketId.value === ticket.id}
                  onToggle-messages-visible={() => toggle(ticket.id)}
                  onTicket-changed={(onRead?: () => void) => {
                    readAnew(onRead)
                    // the mark in the menu as the member's write leaves it, not with the next beat
                    pollChatNow()
                  }}
                />
              </div>
            ))}
          </div>
        )}
        <PaginatorRouteParamsPage
          modelValue={currentPage.value}
          pageSize={PAGE_SIZE}
          totalCount={count.value}
          loading={loading.value}
          onUpdate:modelValue={(page: number) => {
            currentPage.value = page
          }}
        />
      </>
    )
  },
})
