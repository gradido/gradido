// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { fileLinkLabel, type MessagePart, messageParts } from 'shared/browser'
import { icon } from '@/components/ui/icon'
import { formatGddForView } from '@/components/ui/viewHelper'
import { d, t } from '@/i18n'
import fileDocument from '~icons/mdi/file-document-outline'
import openInNew from '~icons/mdi/open-in-new'
import classes from './FileCard.module.css'

/**
 * A link to files on SwissTransfer or another service, as a card in place of the address. It
 * names where it leads, and asks the service nothing before somebody clicks it: that would tell a
 * third party that the message was read.
 */
function fileCard(href: string, service: string) {
  return m(
    'a',
    {
      class: classes['chat-file-card'],
      href,
      target: '_blank',
      rel: 'noopener noreferrer',
      'data-test': 'chat-file-card',
    },
    m('span', { class: classes['chat-file-card-icon'] }, icon(fileDocument)),
    m(
      'span',
      { class: classes['chat-file-card-text'] },
      m('span', { class: classes['chat-file-card-title'] }, t('chatThread.fileCard', { service })),
      m('span', { class: classes['chat-file-card-where'] }, fileLinkLabel(href)),
    ),
    icon(openInNew, { class: classes['chat-file-card-go'] }),
  )
}

function word(part: MessagePart) {
  switch (part.type) {
    case 'link':
      return m('a', { href: part.text, target: '_blank', rel: 'noopener' }, part.text)
    case 'file':
      return m('span', fileCard(part.text, part.service))
    case 'bold':
      return m('strong', part.text)
    case 'date':
      return m('span', part.date ? d(part.date, 'short') : part.text, m('br'))
    case 'amount':
      return m(
        'span',
        m('br'),
        ` ${part.amount === null ? `${part.text} GDD` : formatGddForView(part.amount)}`,
      )
    case 'groups':
      return m('span', m('br'), ` ${part.text || t('contribution.creationGroup.none')}`)
    default:
      return m('span', part.text)
  }
}

/**
 * The words of a thread's message, or of a support request: links to click, links to files as
 * cards, bold runs, an older version's date, amount and groups.
 */
export function messageWords(message: string, type: string) {
  return messageParts(message, type).map(word)
}
