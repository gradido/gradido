// AI-GENERATED — not an architecture reference
import { creationGroupsAndHandledSupport } from '@/graphql/creationGroups.graphql'
import {
  adminCloseSupportTicket,
  adminDeleteSupportTicket,
  adminListSupportTickets,
  adminListSupportTicketsCount,
  adminReassignSupportTicket,
  supportTicketsMenu,
} from '@/graphql/supportTickets.graphql'
import { keepLastSearch, keepLastTab, lastSearch, lastTab } from '@/utils/lastSearch'
// the creation page's rules for its tabs, under its class, which this page carries too
import '@/pages/CreationConfirm.css'
import BootstrapTooltip from 'bootstrap/js/dist/tooltip'
import m, { type ClassComponent } from 'mithril'
import * as v from 'valibot'
import { AiChat } from '@/components/AiChat'
import { ConfirmModal } from '@/components/bootstrap/ConfirmModal'
import { Pagination } from '@/components/bootstrap/Pagination'
import { Tabs } from '@/components/bootstrap/Tabs'
import {
  type SupportDecision,
  type SupportTableKind,
  SupportTicketsTable,
} from '@/components/support/SupportTicketsTable'
import { ThemedSelect } from '@/components/ThemedSelect'
import { toastError, toastSuccess } from '@/components/Toasts'
import { UserQuery } from '@/components/UserQuery'
import { WaitingNote } from '@/components/WaitingNote'
import { CONFIG } from '@/config'
import {
  creationGroupFilterArguments,
  creationGroupFilterOptions,
  HANDLED_FILTER,
} from '@/data/Contribution.logic'
import {
  creationGroupsAndHandledSupportSchema,
  type NumberedCreationGroup,
} from '@/data/CreationGroup.schema'
import { chosenGroupsOf, hasCrea, isSwitchedOff, mayChooseGroups } from '@/data/Moderator.logic'
import { refusalWords } from '@/data/SupportTicket.logic'
import {
  type ListedSupportTicket,
  supportSwitchSchema,
  supportTicketCountSchema,
  supportTicketListSchema,
} from '@/data/SupportTicket.schema'
import { type WaitingLine, waitingLineOf } from '@/data/WaitingLine.logic'
import { graphqlRequest } from '@/graphql/client'
import { t } from '@/i18n'
import {
  adminStore,
  askingHandledSupportGroups,
  keepHandledSupportGroups,
} from '@/store/admin.store'
import { askMemberAvatars } from '@/store/memberAvatars.store'
import { askOpenSupportTickets } from '@/store/openSupportTickets.store'
import { creationGroupsByLabel } from '@/utils/creationGroupLabel'
import { isPhone } from '@/viewport'
import bellIcon from '~icons/bi/bell-fill'
import checkIcon from '~icons/bi/check'
import listIcon from '~icons/bi/list'
import trashIcon from '~icons/bi/trash'

// the page the last search and tab are kept for (lastSearch.ts)
const LAST_SEARCH_PAGE = '/support'
const PAGE_SIZE = 25

type State = ListedSupportTicket['status']

// What each tab shows, in their order: the symbols and colours of the creation page (SUA-007).
const TABS: {
  icon: string
  tone: string
  word: string
  states: State[]
  kind: SupportTableKind
}[] = [
  {
    icon: bellIcon,
    tone: 'text-primary',
    word: 'support.tab.open',
    states: ['OPEN', 'IN_PROGRESS'],
    kind: 'open',
  },
  {
    icon: checkIcon,
    tone: 'text-success',
    word: 'support.tab.closed',
    states: ['CLOSED'],
    kind: 'closed',
  },
  {
    icon: trashIcon,
    tone: 'text-danger',
    word: 'support.tab.deleted',
    states: ['DELETED'],
    kind: 'closed',
  },
  {
    icon: listIcon,
    tone: '',
    word: 'support.tab.all',
    states: ['OPEN', 'IN_PROGRESS', 'CLOSED', 'DELETED'],
    kind: 'all',
  },
]

// The states of the open tab each line of the start page lists: its resubmissions are those of
// both states.
const WAITING_STATES: Record<WaitingLine, State[]> = {
  moderation: ['OPEN'],
  member: ['IN_PROGRESS'],
  resubmission: ['OPEN', 'IN_PROGRESS'],
}

// The two buttons of an open row (K3): what they send, what the question before says, and what
// is said after. Neither mails the member (SUA-018).
const DECISIONS = {
  close: {
    mutation: adminCloseSupportTicket,
    title: 'support.confirmClose.title',
    body: 'support.confirmClose.body',
    yes: 'support.confirmClose.yes',
    variant: 'success',
    done: 'support.closed',
  },
  delete: {
    mutation: adminDeleteSupportTicket,
    title: 'support.confirmDelete.title',
    body: 'support.confirmDelete.body',
    yes: 'support.confirmDelete.yes',
    variant: 'danger',
    done: 'support.deleted',
  },
} as const

/**
 * The support requests of the moderator's groups, under one tab per state, 25 to a page, the
 * newest first (K2), searched by text or by a member and filtered by group (K4); a request opens
 * below its row to be read and answered, and an open one is closed with the tick or deleted from
 * its row (K3), or handed on to another group (K4). After every write -- done or refused -- the
 * page asks for its list and for its counts anew: what a request is now, the
 * server says. The search and the tab are
 * kept for each moderator on this device (lastSearch.ts); the group filter opens on "Meine Gruppen"
 * (MG2) -- for a moderator with a scope on all they see -- and is not kept. A line of the start
 * page (`?waiting=…`) opens the open tab on just what it counts, under a note with ✕ (Bernd,
 * 01.12.2026). Who has Crea has her chat in the corner, for the answers (C1).
 *
 * Above the list the switch of new requests (K5, SUA-019): an administrator ticks it on and off --
 * off only after a question that names the requests still open --, a moderator reads a line while
 * it is off.
 */
export class Support implements ClassComponent {
  private readonly moderator = adminStore.moderator
  // The line of the start page that led here, else null -- as on the creation page: the open tab,
  // no search, the first group. Another tab, or its ×, takes it away.
  private waiting = waitingLineOf(m.route.param('waiting'))
  private tab = this.waiting ? 0 : lastTab(LAST_SEARCH_PAGE, this.moderator?.gradidoID, TABS.length)
  private query = this.waiting ? '' : lastSearch(LAST_SEARCH_PAGE, this.moderator?.gradidoID)
  private groups: NumberedCreationGroup[] = []
  // The first choice on offer, known before the groups are: "Meine Gruppen" for whoever sees every
  // group, whether or not the admin knows the choice yet (MG2); for a moderator with a scope all
  // they see. Who switched the support off (MG5) opens on everything: nothing of it is theirs.
  private group =
    this.moderator && !isSwitchedOff(this.moderator, adminStore.handledSupportGroups)
      ? creationGroupFilterOptions(this.moderator, [], null)[0].value
      : ''
  // A kept search that finds nothing any more gives way to the whole list -- on the first answer
  // only: a search given here stays, also where it finds nothing.
  private keptOnTrial = this.query !== ''
  // on the open tab what waits for a resubmission is hidden, at every opening: not kept (K4)
  private hideResubmission = true
  private tooltip?: BootstrapTooltip
  private page = 1
  private tickets: ListedSupportTicket[] = []
  private count = 0
  // The number at "Offen", as on the creation page: the open requests the search, the group and the
  // box let through, on all pages -- the answer of the open tab's list, beside another tab a count
  // of its own. Where it is the badges' count (MG2), it starts from theirs.
  private openCount =
    !this.waiting && this.query === '' && this.group === HANDLED_FILTER
      ? adminStore.openSupportTickets
      : 0
  // the question about it last asked: an answer to one before is dropped
  private openAsked = 0
  // the question last asked: an answer to one before is dropped
  private asked = 0
  // the row button the moderator is asked about
  private decision: { ticket: ListedSupportTicket; decision: SupportDecision } | null = null
  // the requests a decision is on its way for: a second click sends nothing
  private readonly deciding = new Set<number>()
  // whether members file new requests (K5): null until the server said, and then nothing is shown
  private supportActive: boolean | null = null
  // the question for the groups and the choice, on its way from the page's opening
  private choice: Promise<void> = Promise.resolve()

  oninit() {
    if (this.waiting) {
      // kept as the last search and tab, and gone from the address: a reload opens on what is kept
      keepLastSearch(LAST_SEARCH_PAGE, this.moderator?.gradidoID, '')
      keepLastTab(LAST_SEARCH_PAGE, this.moderator?.gradidoID, 0)
      m.route.set(LAST_SEARCH_PAGE, undefined, { replace: true })
    }
    // The groups and the choice in a request of their own, as the creation page asks (MG2): the
    // first list does not wait for them. The choice -- the column "Support" of the page of the
    // choice (MG2b) -- changes the words of the filter, and whether "(mit und ohne Gruppe)" stands
    // for "" or HANDLED_FILTER.
    const of = this.moderator?.gradidoID
    const choiceAsked = askingHandledSupportGroups()
    this.choice = graphqlRequest(creationGroupsAndHandledSupport).then((answer) => {
      if (answer.success) {
        const { creationGroups, handledSupportGroups } = v.parse(
          creationGroupsAndHandledSupportSchema,
          answer.value,
        )
        this.groups = creationGroupsByLabel(creationGroups)
        keepHandledSupportGroups(of, handledSupportGroups, choiceAsked)
        // "" is offered beside a choice only, to whoever may choose. Picked while the page still
        // knew one that was cleared on another device, the same list is called by the row that now
        // means everything. A moderator of groups and of no group begins on "" (SUA-026): his stays.
        const off = isSwitchedOff(this.moderator, adminStore.handledSupportGroups)
        if (
          this.group === '' &&
          mayChooseGroups(this.moderator) &&
          !off &&
          !chosenGroupsOf(this.moderator, adminStore.handledSupportGroups)
        ) {
          this.group = HANDLED_FILTER
        } else if (off && this.group === HANDLED_FILTER) {
          // asked before the admin knew: nothing of the support is theirs (MG5). No search given
          // here: a kept one stays on trial, for this list to judge (coderabbit on #4318).
          this.group = ''
          this.load(1)
          if (this.tab !== 0) {
            this.countOpen()
          }
        }
      }
    })
    this.load(this.page)
    askOpenSupportTickets()
    if (this.tab !== 0) {
      this.countOpen()
    }
    this.askSwitch()
  }

  // In a request of its own, as the groups are: the switch is the community's, not the list's.
  private async askSwitch() {
    const answer = await graphqlRequest(supportTicketsMenu)
    if (answer.success) {
      this.supportActive =
        v.parse(supportSwitchSchema, answer.value).supportTicketsMenu?.active ?? null
    }
  }

  /**
   * While new requests are off (K5), a line says so above the search; an administrator's leads to
   * where it is switched, Einstellungen → Support (SupportSettings.ts). Nothing while they are on,
   * or where the server could not say.
   */
  private switchRow() {
    if (this.supportActive !== false) {
      return null
    }
    const line = t('support.switch.off')
    return m(
      'p.mt-2.mb-0.support-switch-off',
      this.moderator?.role === 'ADMIN'
        ? m(
            m.route.Link,
            { href: '/support-settings', 'data-test': 'support-switch-settings' },
            line,
          )
        : line,
    )
  }

  /**
   * Asks for a page of the tab. The page counts as shown only once its requests are there: a page
   * that fails to come leaves the one before in place, list and pager alike. A page beyond the
   * last -- its last request just closed or deleted -- gives way to the last one there is.
   */
  private async load(page: number) {
    const asked = ++this.asked
    // the open tab's list answers the number at "Offen", by its own mark: also where the page has
    // asked for another list since
    const opens = this.tab === 0
    const openAsked = opens ? ++this.openAsked : 0
    const answer = await graphqlRequest(adminListSupportTickets, {
      ...this.filterOf(this.tab),
      currentPage: page,
      pageSize: PAGE_SIZE,
    })
    const list = answer.success
      ? v.parse(supportTicketListSchema, answer.value).adminListSupportTickets
      : null
    if (list && opens && openAsked === this.openAsked) {
      this.openCount = list.count
    }
    if (asked !== this.asked) {
      return
    }
    if (!list) {
      toastError(t('support.loadFailed'))
      return
    }
    const { count, tickets } = list
    if (this.keptOnTrial && count === 0) {
      // "Meine Gruppen" switched off finds nothing, whatever the search (MG5): then the choice asks
      // for another list, and that one judges it
      await this.choice
      if (asked !== this.asked) {
        return
      }
      this.query = ''
      this.searchAnew()
      return
    }
    this.keptOnTrial = false
    const last = Math.max(1, Math.ceil(count / PAGE_SIZE))
    if (page > last) {
      this.load(last)
      return
    }
    this.page = page
    this.tickets = tickets
    this.count = count
    askMemberAvatars(tickets.flatMap((ticket) => ticket.user ?? []))
  }

  /**
   * The number at "Offen" asked on its own, beside another tab: the count of the open tab's list,
   * for a page of one -- the server has no count of its own for a search and a group --, and
   * nothing of that one request.
   */
  private async countOpen() {
    const openAsked = ++this.openAsked
    const answer = await graphqlRequest(adminListSupportTicketsCount, {
      ...this.filterOf(0),
      currentPage: 1,
      pageSize: 1,
    })
    if (answer.success && openAsked === this.openAsked) {
      this.openCount = v.parse(supportTicketCountSchema, answer.value).adminListSupportTickets.count
    }
  }

  // What a list of the tab asks for: on the open tab the states of the start page's line that led
  // here, and the resubmissions hidden by the box -- or, for that line, only those. Sent only where
  // it narrows: every other list asks as it did before the lines.
  private filterOf(tab: number) {
    const open = tab === 0
    const onlyResubmission = open && this.waiting === 'resubmission'
    return {
      statuses: open && this.waiting ? WAITING_STATES[this.waiting] : TABS[tab].states,
      query: this.query,
      ...creationGroupFilterArguments(this.group),
      // the resubmissions are hidden on the open tab only
      hideResubmission: open && this.hideResubmission && !onlyResubmission,
      ...(onlyResubmission ? { onlyResubmission } : {}),
    }
  }

  // The search, the group or the box changed: the list from its first page -- a later one may not
  // be in a narrower list --, and beside another tab the number at "Offen" asked anew.
  private searchAnew() {
    this.keptOnTrial = false
    keepLastSearch(LAST_SEARCH_PAGE, this.moderator?.gradidoID, this.query)
    this.load(1)
    if (this.tab !== 0) {
      this.countOpen()
    }
  }

  /**
   * After a write: the page as it is now, the count of the badges, and beside another tab the
   * number at "Offen".
   */
  private written() {
    this.load(this.page)
    askOpenSupportTickets()
    if (this.tab !== 0) {
      this.countOpen()
    }
  }

  // The question closes before the yes is acted on (ConfirmModal): what was asked comes along.
  private async decide({
    ticket,
    decision,
  }: {
    ticket: ListedSupportTicket
    decision: SupportDecision
  }) {
    if (this.deciding.has(ticket.id)) {
      return
    }
    this.deciding.add(ticket.id)
    const answer = await graphqlRequest(DECISIONS[decision].mutation, {
      supportTicketId: ticket.id,
    })
    this.deciding.delete(ticket.id)
    if (answer.success) {
      toastSuccess(t(DECISIONS[decision].done))
    } else {
      toastError(refusalWords(answer.error.messages, 'support.messagesReached'))
    }
    this.written()
  }

  /**
   * Hands a request on to the group `creationGroupId`, null for none (K4), without a mail; whether
   * the server took it. Then the page as it is now: by the moderator's groups the request may have
   * left the list.
   */
  private async reassign(ticket: ListedSupportTicket, creationGroupId: number | null) {
    const answer = await graphqlRequest(adminReassignSupportTicket, {
      supportTicketId: ticket.id,
      creationGroupId,
    })
    if (answer.success) {
      toastSuccess(t('support.reassigned'))
    } else {
      toastError(refusalWords(answer.error.messages, 'support.reassignedReached'))
    }
    this.written()
    return answer.success
  }

  view() {
    const phone = isPhone()
    const showChat = CONFIG.ANTHROPIC_ACTIVE && hasCrea(this.moderator)
    const pending = this.decision
    const asked = pending ? DECISIONS[pending.decision] : null
    const chosen = chosenGroupsOf(this.moderator, adminStore.handledSupportGroups)
    const off = isSwitchedOff(this.moderator, adminStore.handledSupportGroups)
    // `creation-confirm` as well: the rules of the creation page's search row and tabs hold here
    return m('.support-tickets.creation-confirm', [
      // the page's name, the menu's word, as the start page and "Meine Gruppen" have theirs
      m('h2.h4.mb-3', t('navbar.support')),
      // the line while new requests are off, a row of its own above the search (K5)
      this.switchRow(),
      // the search and the group side by side; on a narrow window one above the other
      m('.creation-filters.mt-2.mb-2', [
        m(UserQuery, {
          class: 'creation-search',
          placeholder: t('user_memo_search'),
          value: this.query,
          oninput: (query: string) => {
            this.query = query
            this.searchAnew()
          },
        }),
        m(ThemedSelect, {
          class: 'creation-group-filter',
          'data-test': 'support-group-filter',
          value: this.group,
          options: this.moderator
            ? creationGroupFilterOptions(this.moderator, this.groups, chosen, off)
            : [],
          // a way to the page of the choice, below the groups: leaves the filter as it is
          link: mayChooseGroups(this.moderator)
            ? {
                href: '/my-groups',
                text: t(
                  chosen || off ? 'creationGroupFilter.editMine' : 'creationGroupFilter.chooseMine',
                ),
                'data-test': 'support-group-filter-mine',
              }
            : undefined,
          onchange: (group: string) => {
            this.group = group
            this.searchAnew()
          },
        }),
      ]),
      // not beside the line of the resubmissions, which lists only them
      this.tab === 0 && this.waiting !== 'resubmission'
        ? // the word is the label of the box, so a tap on it ticks the box too
          m('p.mb-4.d-flex.align-items-center.hide-resubmission-row', [
            m('input.hideResubmission#hide-resubmission', {
              type: 'checkbox',
              checked: this.hideResubmission,
              onchange: (event: Event) => {
                this.hideResubmission = (event.target as HTMLInputElement).checked
                this.searchAnew()
              },
            }),
            m(
              'label.ms-2',
              {
                for: 'hide-resubmission',
                oncreate: ({ dom }: m.VnodeDOM) => {
                  this.tooltip = new BootstrapTooltip(dom, {
                    title: t('support.hideResubmissionTooltip'),
                  })
                },
                onremove: () => this.tooltip?.dispose(),
              },
              t('hide_resubmission'),
            ),
          ])
        : null,
      this.waiting
        ? m(WaitingNote, {
            line: this.waiting,
            onclear: () => {
              this.waiting = null
              this.searchAnew()
            },
          })
        : null,
      m(
        'div',
        m(Tabs, {
          class: 'creation-tabs page-tabs',
          contentClass: 'mt-3',
          fill: true,
          active: this.tab,
          onchange: (tab: number) => {
            this.tab = tab
            // The line of the start page is one of the open tab: another tab ends it, and the
            // number at "Offen" is counted anew without it.
            const lineEnded = this.waiting !== null
            this.waiting = null
            keepLastTab(LAST_SEARCH_PAGE, this.moderator?.gradidoID, tab)
            // the tab before goes at once, its pages too: none of them may be asked for in this one;
            // the search, the group and the box stay, and with them the number at "Offen"
            this.tickets = []
            this.count = 0
            this.page = 1
            this.keptOnTrial = false
            this.load(1)
            if (lineEnded) {
              this.countOpen()
            }
          },
          // on a phone the symbol stands above the word (App.css) and the number at the corner of
          // the tab (CreationConfirm.css)
          tabs: TABS.map(({ icon, tone, word }, index) => ({
            title: [
              m.trust(tone ? icon.replace('<svg ', `<svg class="${tone}" `) : icon),
              ' ',
              m('span.tab-word', t(word)),
              ' ',
              index === 0 && this.openCount > 0
                ? m('span.badge.text-body.bg-body-secondary.tab-badge', this.openCount)
                : null,
            ],
          })),
        }),
      ),
      // at the desk the table keeps clear of the chat's button, as on the creation page
      m(SupportTicketsTable, {
        class: showChat && !phone ? 'mt-4 beside-crea-chat' : 'mt-4',
        tickets: this.tickets,
        kind: TABS[this.tab].kind,
        phone,
        ondecide: (ticket: ListedSupportTicket, decision: SupportDecision) => {
          this.decision = { ticket, decision }
        },
        onsearch: (search: string) => {
          this.query = search
          this.searchAnew()
        },
        groups: this.groups,
        onassign: (ticket: ListedSupportTicket, creationGroupId: number | null) =>
          this.reassign(ticket, creationGroupId),
        onwritten: () => this.written(),
      }),
      // on a phone `‹`, three numbers and `›`; at the desk five places with the ellipses, and « »
      m(Pagination, {
        class: 'justify-content-center pagination-lg b-pagination-pills phone-pager',
        page: this.page,
        pages: Math.ceil(this.count / PAGE_SIZE),
        limit: phone ? 3 : 5,
        noEndButtons: phone,
        onpage: (page: number) => this.load(page),
      }),
      pending && asked
        ? m(ConfirmModal, {
            title: t(asked.title),
            body: t(asked.body),
            yes: t(asked.yes),
            variant: asked.variant,
            onyes: () => this.decide(pending),
            onclose: () => {
              this.decision = null
            },
          })
        : null,
      showChat ? m(AiChat, { kind: 'support' }) : null,
    ])
  }
}
