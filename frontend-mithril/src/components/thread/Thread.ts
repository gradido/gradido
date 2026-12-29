// AI-GENERATED — not an architecture reference
import { type PictureInput, pictureFailure } from '@frontend/utils/messagePicture'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { t } from '@/i18n'
import arrowUp from '~icons/bi/arrow-up-short'
import { AttachFile } from './AttachFile'
import { Attachments } from './Attachments'
import { PictureDraft } from './PictureDraft'
import { type ShownMessage, ThreadMessage } from './ThreadMessage'

export type ThreadAttrs = {
  messages: ShownMessage[]
  /** whether the member may write into it now */
  canReply: boolean
  /** Sends the member's words, and a picture; true once they are there, else it said why not. */
  send: (words: string, picture: PictureInput | null) => Promise<boolean>
  /** whether a picture may go with the words, or alone */
  takesPicture?: boolean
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
  readonly #picture = new PictureDraft()

  async #send(send: ThreadAttrs['send']) {
    this.#picture.held = true
    try {
      if (await send(this.#words, await this.#picture.input())) {
        this.#words = ''
        this.#picture.clear()
        toastSuccess(t('message.reply'))
      }
    } catch (error) {
      // the picture did not become small enough: nothing was sent
      toastError(pictureFailure(t, error) ?? t('support.failed'))
    } finally {
      this.#picture.held = false
    }
  }

  view({
    attrs: { messages, canReply, send, takesPicture, maxLength, onclose },
  }: m.Vnode<ThreadAttrs>) {
    const picture = this.#picture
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
            { onpaste: takesPicture ? picture.onpaste : undefined },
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
              takesPicture
                ? m(Attachments, { class: 'mt-2', draft: picture })
                : m(AttachFile, { class: 'mt-2' }),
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
                        picture.clear()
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
                      disabled: (this.#words === '' && !picture.chosen) || picture.opening,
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
