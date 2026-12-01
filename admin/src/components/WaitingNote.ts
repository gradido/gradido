// AI-GENERATED — not an architecture reference

import m, { type ClassComponent, type Vnode } from 'mithril'
import classes from '@/components/WaitingNote.module.css'
import type { WaitingLine } from '@/data/WaitingLine.logic'
import { t } from '@/i18n'
import closeIcon from '~icons/ic/baseline-close'

interface Attrs {
  line: WaitingLine
  onclear: () => void
}

/**
 * Above the tabs while a page lists only the line of the start page that led there (Bernd,
 * 01.12.2026): which line, and its ×, which shows all that is open again -- the × of the search
 * field (UserQuery).
 */
export class WaitingNote implements ClassComponent<Attrs> {
  view({ attrs: { line, onclear } }: Vnode<Attrs>) {
    return m(
      'div.mb-4',
      m('span', { class: classes.note, 'data-test': 'waiting-note' }, [
        m('span', t(`waitingNote.${line}`)),
        m(
          'button.btn',
          {
            type: 'button',
            class: classes.clear,
            'aria-label': t('waitingNote.clear'),
            title: t('waitingNote.clear'),
            onclick: onclear,
            'data-test': 'waiting-note-clear',
          },
          m.trust(closeIcon.replace('<svg ', '<svg aria-hidden="true" ')),
        ),
      ]),
    )
  }
}
