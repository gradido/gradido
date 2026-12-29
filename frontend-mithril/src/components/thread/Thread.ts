// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { toastSuccess } from '@/components/ui/Toasts'
import { t } from '@/i18n'
import type { ThreadMessage as Message } from '@/schema'
import arrowUp from '~icons/bi/arrow-up-short'
import { AttachFile } from './AttachFile'
import { ThreadMessage } from './ThreadMessage'

export type ThreadAttrs = {
  messages: Message[]
  /** whether the member may write into it now */
  canReply: boolean
  /** Sends the member's words; true once they are in the thread, else it said why not. */
  send: (words: string) => Promise<boolean>
  /** where the server stops the words */
  maxLength?: number
  onclose: () => void
}

/**
 * The thread under a contribution or a support request: its messages, the reply field while the
 * member may write, and the button that folds it away.
 */
export class Thread implements m.ClassComponent<ThreadAttrs> {
  #words = ''

  view({ attrs: { messages, canReply, send, maxLength, onclose } }: m.Vnode<ThreadAttrs>) {
    return m(
      '.contribution-messages-list',
      m(
        'div',
        messages.map((message) => m('.mt-3', { key: message.id }, m(ThreadMessage, { message }))),
      ),
      m(
        'div',
        canReply &&
          m(
            '.contribution-messages-formular',
            m('small.ps-2.pt-3', t('form.reply')),
            m(
              'div',
              m('textarea.form-control', {
                value: this.#words,
                placeholder: t('form.memo'),
                maxlength: maxLength,
                rows: 8,
                // the template's height of a field would override `rows`
                style: { height: 'auto' },
                oninput: (event: InputEvent & { target: HTMLTextAreaElement }) => {
                  this.#words = event.target.value
                },
              }),
              m(AttachFile, { class: 'mt-2' }),
              m(
                '.row.mt-4.mb-4',
                m(
                  '.col',
                  m(
                    'button.btn.btn-secondary',
                    {
                      type: 'button',
                      onclick: () => {
                        this.#words = ''
                      },
                    },
                    t('form.cancel'),
                  ),
                ),
                m(
                  '.col.text-end',
                  m(
                    BusyButton,
                    {
                      class: 'btn-gradido',
                      disabled: this.#words === '',
                      onclick: async () => {
                        if (await send(this.#words)) {
                          this.#words = ''
                          toastSuccess(t('message.reply'))
                        }
                      },
                    },
                    t('form.reply'),
                  ),
                ),
              ),
            ),
          ),
      ),
      m(
        '.text-center.pointer',
        { style: { clear: 'both' } },
        m(
          'button.btn.btn-outline-primary',
          { type: 'button', onclick: onclose },
          icon(arrowUp),
          ` ${t('form.collapse')}`,
        ),
      ),
    )
  }
}
