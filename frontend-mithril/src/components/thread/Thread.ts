// AI-GENERATED — not an architecture reference
import type { PictureInput } from '@frontend/utils/messagePicture'
import m from 'mithril'
import { withFileLink } from 'shared/browser'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { toastSuccess } from '@/components/ui/Toasts'
import { t } from '@/i18n'
import type { ThreadMessage as Message } from '@/schema'
import arrowUp from '~icons/bi/arrow-up-short'
import { Attachments, withClip } from './Attachments'
import { AttachmentsDraft } from './AttachmentsDraft'
import type { PictureQuery } from './pictureQueries'
import { ThreadMessage } from './ThreadMessage'

export type ThreadAttrs = {
  messages: Message[]
  pictureQuery: PictureQuery
  /** whether the member may write into it now */
  canReply: boolean
  /** Sends the member's words, and a picture; true once they are there, else it said why not. */
  send: (words: string, picture: PictureInput | null) => Promise<boolean>
  /** where the server stops the words, a link to a file among them */
  maxLength: number
  onclose: () => void
}

/**
 * The thread under a contribution or a support request: its messages, the reply field while the
 * member may write, and the button that folds it away.
 */
export class Thread implements m.ClassComponent<ThreadAttrs> {
  #words = ''
  readonly #attachments = new AttachmentsDraft()

  #clear() {
    this.#words = ''
    this.#attachments.clear()
  }

  #send(send: ThreadAttrs['send']) {
    return this.#attachments.send(async (image) => {
      if (await send(withFileLink(this.#words, this.#attachments.link), image ?? null)) {
        this.#clear()
        toastSuccess(t('message.reply'))
      }
    })
  }

  view({
    attrs: { messages, pictureQuery, canReply, send, maxLength, onclose },
  }: m.Vnode<ThreadAttrs>) {
    const attachments = this.#attachments
    const nothing = !this.#words && !attachments.chosen && !attachments.link
    const wordsMax = attachments.wordsMax(maxLength)
    const tooLong = this.#words.length > wordsMax
    return m(
      '.contribution-messages-list',
      m(
        'div',
        messages.map((message) =>
          m('.mt-3', { key: message.id }, m(ThreadMessage, { message, pictureQuery })),
        ),
      ),
      m(
        'div',
        canReply &&
          m(
            '.contribution-messages-formular',
            { onpaste: attachments.onpaste },
            m('small.ps-2.pt-3', t('form.reply')),
            m(
              'div',
              withClip(
                attachments,
                m('textarea.form-control', {
                  value: this.#words,
                  placeholder: t('form.memo'),
                  maxlength: wordsMax,
                  // what is typed while they are on their way would go with them, or be lost
                  disabled: attachments.held,
                  rows: 8,
                  // the template's height of a field would override `rows`
                  style: { height: 'auto' },
                  oninput: (event: InputEvent & { target: HTMLTextAreaElement }) => {
                    this.#words = event.target.value
                  },
                }),
              ),
              // the link came after the words, and left them less room
              tooLong &&
                m(
                  '.small.text-danger',
                  { role: 'alert' },
                  t('form.validation.memo.max', { max: wordsMax }),
                ),
              m(Attachments, { draft: attachments }),
              m(
                '.row.mt-4.mb-4',
                m(
                  '.col',
                  m(
                    'button.btn.btn-secondary',
                    {
                      type: 'button',
                      onclick: () => this.#clear(),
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
                      disabled: nothing || tooLong || !attachments.ready,
                      onclick: () => this.#send(send),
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
