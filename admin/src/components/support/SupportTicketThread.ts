// AI-GENERATED — not an architecture reference

import m, { type ClassComponent, type Vnode } from 'mithril'
import * as v from 'valibot'
import { toastError } from '@/components/Toasts'
import { supportPicture } from '@/components/thread/pictureQueries'
import { ThreadMessageItem } from '@/components/thread/ThreadMessageItem'
import type { ThreadMessage } from '@/data/Contribution.schema'
import { threadAuthors } from '@/data/ContributionThread.logic'
import { type ListedSupportTicket, supportThreadSchema } from '@/data/SupportTicket.schema'
import { graphqlRequest } from '@/graphql/client'
import { adminListSupportTicketMessages } from '@/graphql/supportTickets.graphql'
import { d, t } from '@/i18n'
import { askMemberAvatars } from '@/store/memberAvatars.store'
import { attachRemark, detachRemark, type RemarkCard, takeRemark } from '@/store/userRemarks.store'
import { MemberLine } from '../creationConfirm/MemberLine'
import { SupportAnswerForm } from './SupportAnswerForm'
import { SupportMatchingLine } from './SupportMatchingLine'

/** A request whose member is there to be shown; a deleted member's request does not open. */
export type TicketWithMember = ListedSupportTicket & {
  user: NonNullable<ListedSupportTicket['user']>
}

interface Attrs {
  ticket: TicketWithMember
  /** after a write of the form: the list and the count anew */
  onwritten: () => void
}

/**
 * An opened support request: its member with the ways into the wallet and the moderation's remark
 * on them, as on an opened contribution, the thread with the member, the internal notes among it
 * (K2), and the form to answer or to note (K3) -- not under a deleted request. The thread and the
 * remark come in one request, at the opening and after every write of the form.
 */
export class SupportTicketThread implements ClassComponent<Attrs> {
  private messages: ThreadMessage[] = []
  private remark!: RemarkCard
  // the question last asked: an answer to one before is dropped
  private asked = 0

  oninit({ attrs: { ticket } }: Vnode<Attrs>) {
    const name = ticket.user.alias || ticket.user.firstName
    this.remark = attachRemark(ticket.userId, () => toastError(t('remark.failedClosed', { name })))
    this.load(ticket)
  }

  onremove() {
    detachRemark(this.remark)
  }

  // A handing on from the row's dropdown (K4) leaves a line in the thread: where the opened row
  // comes back in the new list with another group, its thread loads anew.
  onbeforeupdate({ attrs: { ticket } }: Vnode<Attrs>, { attrs: { ticket: before } }: Vnode<Attrs>) {
    if (ticket.id === before.id && ticket.creationGroupTag !== before.creationGroupTag) {
      this.load(ticket)
    }
  }

  private async load({ id, userId }: TicketWithMember) {
    const asked = ++this.asked
    const answer = await graphqlRequest(adminListSupportTicketMessages, {
      supportTicketId: id,
      userId,
    })
    if (asked !== this.asked) {
      return
    }
    if (!answer.success) {
      // the server's codes in the moderator's words: gone, out of reach, or not loaded
      toastError(
        t(
          answer.error.messages.includes('SUPPORT_TICKET_NOT_FOUND')
            ? 'support.notFound'
            : 'support.loadFailed',
        ),
      )
      return
    }
    const { userRemark, adminListSupportTicketMessages: thread } = v.parse(
      supportThreadSchema,
      answer.value,
    )
    this.messages = thread
    takeRemark(this.remark, userRemark)
    askMemberAvatars(threadAuthors(thread))
  }

  view({ attrs: { ticket, onwritten } }: Vnode<Attrs>) {
    return m('.contribution-messages-list', [
      m('.list-group', [
        m(MemberLine, { member: ticket.user, email: ticket.userEmail ?? '', remark: this.remark }),
        // the number first: the member and the mail call the request by it (K4)
        m(
          '.list-group-item',
          `${t('support.number', { number: ticket.id })}, ${t('registered')}: ${d(new Date(ticket.user.createdAt))}, ${t('support.sent')}: ${d(new Date(ticket.createdAt))}`,
        ),
        m(SupportMatchingLine, { ticket }),
      ]),
      m(
        '.container',
        this.messages.map((message) =>
          m(
            'div',
            { key: message.id },
            m(ThreadMessageItem, {
              message,
              pictureQuery: supportPicture,
              contributionUserId: ticket.userId,
            }),
          ),
        ),
      ),
      // A deleted request takes nothing more (the server refuses it as well).
      ticket.status === 'DELETED'
        ? null
        : m(SupportAnswerForm, {
            ticket,
            onwritten: () => {
              this.load(ticket)
              onwritten()
            },
          }),
    ])
  }
}
