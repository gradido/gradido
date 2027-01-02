// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { t } from '@/i18n'

export type SendResultAttrs = {
  /** what went wrong, in the server's words or the wallet's; none where it went out */
  failure?: { title: string; reason?: string }
  /** the sentence of what went out */
  message?: string
  onback: () => void
}

/** What became of a transfer or a letter: thanks, or why not. */
export class SendResult implements m.ClassComponent<SendResultAttrs> {
  view({ attrs: { failure, message, onback } }: m.Vnode<SendResultAttrs>) {
    if (failure) {
      return m(
        '.bg-white.app-box-shadow.gradido-border-radius.p-4',
        m(
          'div',
          m('.gradido-font-15rem', t('form.sorry')),
          m('hr'),
          m('.test-send_transaction_error', failure.title),
          failure.reason && [m('hr'), m('div', failure.reason)],
        ),
        m(
          'p.text-center.mt-5',
          m('button.btn.btn-secondary', { type: 'button', onclick: onback }, t('form.close')),
        ),
      )
    }
    return m(
      '.bg-white.app-box-shadow.gradido-border-radius.p-3',
      m('.p-4', { 'data-test': 'success-message' }, t('form.thx'), ' ', m('hr'), ' ', message),
      m(
        '.text-center.mt-5',
        m(
          'button.btn.btn-gradido',
          { type: 'button', 'data-test': 'success-message-button', onclick: onback },
          t('back'),
        ),
      ),
    )
  }
}
