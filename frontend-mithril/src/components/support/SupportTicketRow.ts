// AI-GENERATED — not an architecture reference
import { creationGroupLabel } from '@frontend/utils/creationGroupLabel'
import type { PictureInput } from '@frontend/utils/messagePicture'
import m from 'mithril'
import { MESSAGE_MAX_CHARS } from 'shared/browser'
import {
  clickable,
  groupLine,
  statusBadge,
  threadArrow,
} from '@/components/contributions/ContributionRow'
import rowClasses from '@/components/contributions/ContributionRow.module.css'
import { MessagePicture } from '@/components/thread/MessagePicture'
import { messageWords } from '@/components/thread/messageWords'
import { supportPicture } from '@/components/thread/pictureQueries'
import { Thread } from '@/components/thread/Thread'
import { BusyButton } from '@/components/ui/BusyButton'
import { Collapse } from '@/components/ui/Collapse'
import { icon } from '@/components/ui/icon'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { SUPPORT_TICKET_SIGNS } from '@/data/Contribution.logic'
import { session } from '@/data/Session'
import { supportTicketRefusal } from '@/data/SupportTicket.logic'
import { request } from '@/graphql/client'
import {
  closeSupportTicket,
  createSupportTicketMessage,
  setSupportTicketMatchingVisible,
} from '@/graphql/supportTickets'
import { d, t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import {
  createSupportTicketMessageSchema,
  type SupportTicket,
  type SupportTicketStatus,
  supportTicketMessagesSchema,
  type ThreadMessage,
} from '@/schema'
import { booleanAnswer } from '@/schema/Answer'
import chatDots from '~icons/bi/chat-dots'
import { SupportMatchingTick } from './SupportMatchingTick'
import classes from './SupportTicketRow.module.css'

// whole names: PurgeCSS keeps only names it finds
const BADGE: Record<SupportTicketStatus, string> = {
  OPEN: 'text-bg-primary',
  IN_PROGRESS: 'text-bg-primary',
  CLOSED: 'text-bg-success',
  DELETED: 'text-bg-danger',
}
// a closed request may be written into again: it opens anew
const REPLY_STATES: SupportTicketStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED']
const CLOSABLE: SupportTicketStatus[] = ['OPEN', 'IN_PROGRESS']

export type SupportTicketRowAttrs = {
  ticket: SupportTicket
  open: boolean
  ontoggle: () => void
  /** after a write: the list is read anew, and then does what it is handed */
  onchanged: (onread?: () => void) => void
}

/**
 * One of the member's support requests: its sign, number, day, group and words, "Erledigt,
 * danke" while it is open, and its thread, asked for each time it opens and when its state
 * changes.
 */
export class SupportTicketRow implements m.ClassComponent<SupportTicketRowAttrs> {
  #messages: ThreadMessage[] = []
  // the state here, before the list says so
  #status?: SupportTicketStatus
  #listed?: SupportTicketStatus
  #closing = false
  // the tick as pressed, until the list was read anew after the write: one read before it may
  // still come in after it
  #pressed?: boolean
  #presses = 0
  #ticking = false
  // the answer to the newest question only
  #asked = 0

  async #loadThread(id: number) {
    const question = ++this.#asked
    const answer = await restRequest(
      (headers) => restClient.api['support-tickets']({ id }).messages.get({ headers }),
      supportTicketMessagesSchema,
    )
    if (question !== this.#asked) {
      return
    }
    if (!answer.success) {
      return toastError(supportTicketRefusal(answer.error.message))
    }
    this.#messages = answer.value
  }

  oninit({ attrs: { ticket, open } }: m.Vnode<SupportTicketRowAttrs>) {
    this.#listed = ticket.status
    if (open) {
      this.#loadThread(ticket.id)
    }
  }

  onbeforeupdate(
    { attrs: { ticket, open } }: m.Vnode<SupportTicketRowAttrs>,
    old: m.VnodeDOM<SupportTicketRowAttrs>,
  ) {
    // with the request the leave ends, and one opened again starts without
    if (!CLOSABLE.includes(ticket.status)) {
      this.#pressed = undefined
    }
    if (ticket.status !== this.#listed) {
      this.#listed = ticket.status
      this.#status = undefined
      if (ticket.status === 'DELETED') {
        this.#asked++
        this.#messages = []
      } else if (open) {
        this.#loadThread(ticket.id)
      }
    } else if (open && !old.attrs.open) {
      this.#loadThread(ticket.id)
    }
  }

  async #close(ticket: SupportTicket, onchanged: SupportTicketRowAttrs['onchanged']) {
    this.#closing = true
    const answer = await request(
      closeSupportTicket,
      { supportTicketId: ticket.id },
      booleanAnswer('closeSupportTicket'),
    )
    this.#closing = false
    if (answer.success) {
      toastSuccess(t('support.closed'))
      this.#status = 'CLOSED'
    } else {
      toastError(supportTicketRefusal(answer.error.message))
    }
    onchanged()
  }

  async #setMatchingVisible(
    ticket: SupportTicket,
    matchingVisible: boolean,
    onchanged: SupportTicketRowAttrs['onchanged'],
  ) {
    if (this.#ticking) {
      return
    }
    this.#ticking = true
    const press = ++this.#presses
    this.#pressed = matchingVisible
    const answer = await request(
      setSupportTicketMatchingVisible,
      { supportTicketId: ticket.id, matchingVisible },
      booleanAnswer('setSupportTicketMatchingVisible'),
    )
    this.#ticking = false
    if (!answer.success) {
      this.#pressed = undefined
      toastError(supportTicketRefusal(answer.error.message))
    }
    onchanged(() => {
      if (press === this.#presses) {
        this.#pressed = undefined
      }
    })
  }

  async #reply(
    ticket: SupportTicket,
    words: string,
    image: PictureInput | null,
    onchanged: SupportTicketRowAttrs['onchanged'],
  ) {
    const answer = await request(
      createSupportTicketMessage,
      { supportTicketId: ticket.id, message: words, image },
      createSupportTicketMessageSchema,
    )
    if (!answer.success) {
      toastError(supportTicketRefusal(answer.error.message))
      return false
    }
    this.#messages = [...this.#messages, answer.value.createSupportTicketMessage]
    // written into: open for the moderation again
    this.#status = 'OPEN'
    this.#loadThread(ticket.id)
    onchanged()
    return true
  }

  view({ attrs: { ticket, open, ontoggle, onchanged } }: m.Vnode<SupportTicketRowAttrs>) {
    const status = this.#status ?? ticket.status
    const hasThread = status !== 'DELETED'
    const group = ticket.creationGroupTag
      ? creationGroupLabel({ tag: ticket.creationGroupTag, name: ticket.creationGroupName })
      : ''
    const action = (onclick: () => void) => ({ ...clickable(onclick), class: classes.action })
    return m(
      '.support-ticket-list-item.bg-white.app-box-shadow.gradido-border-radius.pt-3.px-3',
      { class: rowClasses['contribution-list-item'] },
      m(
        '.row',
        m('.col-md-2.col-lg-2.col-3', statusBadge(SUPPORT_TICKET_SIGNS[status], BADGE[status])),
        m(
          '.col',
          m(
            '.small.text-muted',
            { 'data-test': 'support-ticket-number' },
            t('support.number', { number: ticket.id }),
          ),
          m('.small', d(ticket.createdAt, 'short')),
          groupLine(group),
          m(
            '.mt-1.mb-3.text-break.word-break',
            { class: classes.text },
            messageWords(ticket.text, 'DIALOG'),
          ),
          ticket.image &&
            m(MessagePicture, {
              class: 'mb-3',
              image: ticket.image,
              query: supportPicture,
              who: t('chatThread.you'),
              name: session.state.member?.alias ?? '',
              at: ticket.createdAt,
              caption: ticket.text,
            }),
          status === 'IN_PROGRESS' &&
            m(
              '.text-danger.pointer.hover-font-bold.mb-3',
              { ...action(ontoggle), 'data-test': 'support-answer-question' },
              `${t('support.answerQuestion')} `,
              m('br'),
              ` ${t('answerNow')}`,
            ),
          CLOSABLE.includes(status) &&
            m(SupportMatchingTick, {
              id: `support-matching-${ticket.id}`,
              checked: this.#pressed ?? ticket.matchingVisible,
              held: this.#ticking,
              onchange: (checked) => this.#setMatchingVisible(ticket, checked, onchanged),
            }),
        ),
        m(
          '.col-md-1.col-lg-1.col-12.text-end.align-items-center',
          hasThread && threadArrow(open, ontoggle),
        ),
      ),
      hasThread &&
        m(
          '.row.p-2.align-items-center',
          { class: classes.actions },
          m(
            '.col-8.text-center',
            CLOSABLE.includes(status) &&
              m(
                BusyButton,
                {
                  class: 'btn-gradido',
                  busy: this.#closing,
                  'data-test': 'support-ticket-done',
                  onclick: () => this.#close(ticket, onchanged),
                },
                t('support.done'),
              ),
          ),
          // the chat in the last third, where a contribution's row has it
          m(
            '.col-4.text-center',
            m(
              '.pointer.d-flex.flex-column.align-items-center',
              { ...action(ontoggle), 'data-test': 'support-ticket-chat' },
              icon(chatDots),
              m('div', t('Chat')),
            ),
          ),
        ),
      m(
        Collapse,
        { open: open && hasThread },
        m(Thread, {
          messages: this.#messages,
          pictureQuery: supportPicture,
          canReply: REPLY_STATES.includes(status),
          maxLength: MESSAGE_MAX_CHARS,
          send: (words, image) => this.#reply(ticket, words, image, onchanged),
          onclose: ontoggle,
        }),
      ),
      m('.pb-3'),
    )
  }
}
