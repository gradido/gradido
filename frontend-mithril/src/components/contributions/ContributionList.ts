// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { creationGroupFilter } from '@frontend/utils/creationGroupFilter'
import { creationGroupLabel, sortedByCreationGroupLabel } from '@frontend/utils/creationGroupLabel'
import m from 'mithril'
import { MESSAGE_MAX_CHARS } from 'shared/browser'
import { repeatWhileVisible } from '@/browser/timer'
import { isPhone } from '@/browser/viewport'
import { Thread } from '@/components/thread/Thread'
import { Collapse } from '@/components/ui/Collapse'
import { Pagination } from '@/components/ui/Pagination'
import { ThemedSelect } from '@/components/ui/ThemedSelect'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { request } from '@/graphql/client'
import {
  createContributionMessage,
  deleteContribution,
  listAllContributions,
  listContributions,
} from '@/graphql/contributions'
import { locale, t } from '@/i18n'
import {
  type CommunityContribution,
  type ContributionStatus,
  type CreationGroup,
  createContributionMessageSchema,
  listAllContributionsSchema,
  listContributionsSchema,
  type OwnContribution,
  type ThreadMessage,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import chatDots from '~icons/bi/chat-dots'
import pencil from '~icons/bi/pencil'
import trash from '~icons/bi/trash'
import { ContributionRow } from './ContributionRow'

export const PAGE_SIZE = 25
// how long typing may pause before the list is asked for what was typed
const SEARCH_PAUSE_MS = 400
const SETTLED: ContributionStatus[] = ['CONFIRMED', 'DELETED']

export type ContributionListAttrs = {
  /** the community's list: no name, no thread, no change */
  community?: boolean
  /** the page shown, from 1 */
  page: number
  /** the change of one of the member's own, with the page it stands on */
  onedit?: (contribution: OwnContribution, page: number) => void
}

// a contribution's state and the messages written to it here, for as long as the list says
// what it said then (`listed`)
type Local = { listed: string; status?: ContributionStatus; added: ThreadMessage[] }

type Answer = {
  count: number
  windowMonths?: number
  rows: (CommunityContribution | OwnContribution)[]
}

/**
 * The member's own contributions or the community's, as the server pages them, searched by
 * words and filtered by group, asked again in the poll's beat. The own carry their actions
 * and their thread, one open at a time; a change or a delete asks the list again.
 */
export class ContributionList implements m.ClassComponent<ContributionListAttrs> {
  #community = false
  #answer?: Answer
  // the variables of the list shown, as text: other ones ask anew
  #asked?: string
  #question = 0
  #page = 1
  // the groups of the filter, asked with the list until they are here
  #groups?: CreationGroup[]
  #typed = ''
  #query = ''
  #group: string | number | null = null
  #searchTimer?: ReturnType<typeof setTimeout>
  #stopPolling?: () => void
  #openThread?: number
  // what happened to a contribution here, until the list says something new of it
  #local = new Map<number, Local>()
  #scrolledTo?: string

  oninit({ attrs }: m.Vnode<ContributionListAttrs>) {
    this.#community = Boolean(attrs.community)
    if (CONFIG.AUTO_POLL_INTERVAL) {
      this.#stopPolling = repeatWhileVisible(CONFIG.AUTO_POLL_INTERVAL, () =>
        this.#load(true).then(() => m.redraw()),
      )
    }
  }

  onremove() {
    this.#stopPolling?.()
    clearTimeout(this.#searchTimer)
  }

  get #variables() {
    return {
      pagination: { currentPage: this.#page, pageSize: PAGE_SIZE, order: 'DESC' },
      filter: { query: this.#query || null, ...creationGroupFilter(this.#group) },
    }
  }

  // the poll's question in the background: it draws once it is answered
  async #load(background = false) {
    const variables = this.#variables
    const asked = JSON.stringify(variables)
    if (asked !== this.#asked) {
      this.#asked = asked
      this.#answer = undefined
    }
    // the answer to the newest question only
    const question = ++this.#question
    const withGroups = this.#groups ? {} : { withGroups: true }
    let answer: Answer | undefined
    // TODO: make response format of listAllContributions and listContributions identical to reduce branchinge here,
    // maybe even make one function, with parameter for all/own
    if (this.#community) {
      const all = await request(
        listAllContributions,
        { ...variables, ...withGroups },
        listAllContributionsSchema,
        { background },
      )
      if (all.success) {
        const d = all.value.listAllContributions
        answer = {
          count: d.contributionCount,
          windowMonths: d.windowMonths,
          rows: d.contributionList,
        }
        this.#groups = all.value.communityCreationGroups
      } else {
        this.#groups = undefined
      }
    } else {
      const own = await request(
        listContributions,
        { ...variables, ...withGroups },
        listContributionsSchema,
        { background },
      )
      if (own.success) {
        const d = own.value.listContributions
        answer = { count: d.contributionCount, rows: d.contributionList }
        this.#groups = own.value.myContributionCreationGroups
      } else {
        this.#groups = undefined
      }
    }
    // a failed turn keeps what is shown: the next asks again
    if (question === this.#question && answer) {
      this.#answer = answer
    }
  }

  #localOf(contribution: OwnContribution) {
    const listed = `${contribution.contributionStatus} ${contribution.messagesCount}`
    let local = this.#local.get(contribution.id)
    if (local?.listed !== listed) {
      local = { listed, added: [] }
      this.#local.set(contribution.id, local)
    }
    return local
  }

  #toPage(page: number) {
    const tab = this.#community ? 'all-contributions' : 'own-contributions'
    m.route.set(`/contributions/${tab}/${page}`)
  }

  // a search or a filter starts at the first page
  #filtered() {
    if (this.#page > 1) {
      this.#toPage(1)
    } else {
      this.#load()
    }
  }

  // once the list is here, the row the address names comes into view
  onupdate() {
    const hash = window.location.hash
    if (hash && hash !== this.#scrolledTo && this.#answer) {
      this.#scrolledTo = hash
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  async #delete(contribution: OwnContribution) {
    if (!window.confirm(t('contribution.delete'))) {
      return
    }
    const answer = await request(
      deleteContribution,
      { id: contribution.id },
      booleanAnswer('deleteContribution'),
    )
    if (!answer.success) {
      return toastError(answer.error.message)
    }
    toastSuccess(t('contribution.deleted'))
    this.#localOf(contribution).status = 'DELETED'
    this.#load()
  }

  async #reply(contribution: OwnContribution, words: string) {
    const answer = await request(
      createContributionMessage,
      { contributionId: contribution.id, message: words },
      createContributionMessageSchema,
    )
    if (!answer.success) {
      toastError(answer.error.message)
      return false
    }
    const local = this.#localOf(contribution)
    local.added.push(answer.value.createContributionMessage)
    // answered: the moderation's turn
    local.status = 'PENDING'
    return true
  }

  #ownRow(contribution: OwnContribution, page: number, onedit: ContributionListAttrs['onedit']) {
    const local = this.#localOf(contribution)
    const status = local.status ?? contribution.contributionStatus
    const settled = SETTLED.includes(status)
    const mayChange = !settled && !contribution.moderatorId
    const hasThread = contribution.messagesCount > 0 && !contribution.moderatorId
    const open = this.#openThread === contribution.id
    const toggle = () => {
      this.#openThread = open ? undefined : contribution.id
    }
    return m(ContributionRow, {
      contribution: { ...contribution, contributionStatus: status },
      actions:
        settled && contribution.messagesCount === 0
          ? undefined
          : [
              mayChange && {
                class: 'test-delete-contribution',
                svg: trash,
                word: t('delete'),
                onclick: () => this.#delete(contribution),
              },
              mayChange && {
                class: 'test-edit-contribution',
                svg: pencil,
                word: t('edit'),
                onclick: () => onedit?.(contribution, page),
              },
              hasThread && { svg: chatDots, word: t('Chat'), onclick: toggle },
            ],
      threadOpen: hasThread ? open : undefined,
      onthread: toggle,
      thread: m(
        Collapse,
        { open },
        contribution.messagesCount > 0 &&
          m(Thread, {
            messages: [...contribution.messages, ...local.added],
            canReply: status === 'PENDING' || status === 'IN_PROGRESS',
            maxLength: MESSAGE_MAX_CHARS,
            send: (words) => this.#reply(contribution, words),
            onclose: toggle,
          }),
      ),
    })
  }

  view({ attrs: { page, onedit } }: m.Vnode<ContributionListAttrs>) {
    this.#page = page
    if (JSON.stringify(this.#variables) !== this.#asked) {
      this.#load()
    }
    const answer = this.#answer
    const filtered = Boolean(this.#query || this.#group)
    const pages = Math.ceil((answer?.count ?? 0) / PAGE_SIZE)
    return [
      this.#community &&
        answer?.windowMonths &&
        m(
          '.text-muted.small.mb-2',
          { 'data-test': 'community-window' },
          t('contribution.communityWindow', { months: answer.windowMonths }),
        ),
      m(
        '.contribution-filter.d-flex.flex-wrap.gap-2.mb-3',
        m('input.form-control.contribution-filter-search', {
          type: 'text',
          value: this.#typed,
          placeholder: t('contribution.filter.search'),
          oninput: (event: InputEvent & { target: HTMLInputElement }) => {
            this.#typed = event.target.value
            clearTimeout(this.#searchTimer)
            this.#searchTimer = setTimeout(() => {
              this.#query = this.#typed
              this.#filtered()
              m.redraw()
            }, SEARCH_PAUSE_MS)
          },
        }),
        m(ThemedSelect<string | number | null>, {
          class: 'contribution-filter-group',
          label: t('contribution.filter.byGroup'),
          value: this.#group,
          options: [
            { value: null, text: t('contribution.filter.all') },
            { value: '*grouped', text: t('contribution.filter.grouped') },
            { value: '*untagged', text: t('contribution.filter.noGroup') },
            ...sortedByCreationGroupLabel(this.#groups ?? [], locale).map((group) => ({
              value: group.id,
              text: creationGroupLabel(group),
            })),
          ],
          onchange: (group) => {
            this.#group = group
            this.#filtered()
          },
        }),
      ),
      answer && answer.rows.length === 0
        ? m(
            '.page-text',
            m(
              'div',
              filtered
                ? t('contribution.filter.noResults')
                : page > 1
                  ? t('contribution.noContributions.emptyPage')
                  : this.#community
                    ? t('contribution.noContributions.allContributions')
                    : t('contribution.noContributions.myContributions'),
            ),
          )
        : m(
            this.#community ? '.contribution-list-all' : '.contribution-list',
            answer?.rows.map((contribution) =>
              m(
                '.mb-3',
                { key: contribution.id },
                m(
                  `#contributionListItem-${contribution.id}`,
                  this.#community
                    ? m(ContributionRow, { contribution, community: true })
                    : this.#ownRow(contribution as OwnContribution, page, onedit),
                ),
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
          onpage: (to: number) => this.#toPage(to),
        }),
    ]
  }
}
