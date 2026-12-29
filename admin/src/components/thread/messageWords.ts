// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { fileLinkLabel, type MessagePart, messageParts } from 'shared/browser'
import { icon } from '@/components/icon'
import { d, n, t } from '@/i18n'
import fileIcon from '~icons/mdi/file-document-outline'
import openInNewIcon from '~icons/mdi/open-in-new'
import classes from './FileCard.module.css'

/**
 * A link to files on SwissTransfer or another service, as the card the wallet shows for it. It
 * names where it leads, and asks the service nothing before somebody clicks it: that would tell a
 * third party that the message was read.
 */
function fileCard(href: string, service: string) {
  return m(
    'a',
    {
      class: classes.fileCard,
      href,
      target: '_blank',
      rel: 'noopener noreferrer',
      'data-test': 'file-card',
    },
    [
      icon(fileIcon, { class: classes.icon, 'aria-hidden': 'true' }),
      m('span', { class: classes.text }, [
        m('span', { class: classes.title }, t('fileTransfer.card', { service })),
        m('span', { class: classes.where }, fileLinkLabel(href)),
      ]),
      icon(openInNewIcon, { class: classes.elsewhere, 'aria-hidden': 'true' }),
    ],
  )
}

function word(piece: MessagePart) {
  switch (piece.type) {
    case 'link':
      return m('a', { href: piece.text, target: '_blank', rel: 'noopener' }, piece.text)
    case 'file':
      return fileCard(piece.text, piece.service)
    case 'bold':
      return m('strong', piece.text)
    case 'date':
      return m('span', [`${piece.date ? d(piece.date) : piece.text} `, m('br')])
    case 'amount':
      return m('span', [
        m('br'),
        ` ${piece.amount === null ? piece.text : n(piece.amount, 'decimal')} GDD`,
      ])
    case 'groups':
      return m('span', [m('br'), ` ${piece.text || t('contribution.noGroup')}`])
    default:
      return m('span', piece.text)
  }
}

/** The words of a thread's message, or of a support request, piece by piece (messageParts). */
export function messageWords(message: string, type: string) {
  return messageParts(message, type).map((piece) => m('span', word(piece)))
}
