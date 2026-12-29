// AI-GENERATED — not an architecture reference
import { isComputer } from '@frontend/utils/isComputer'
import m from 'mithril'
import { SWISSTRANSFER_URL } from 'shared/browser'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import cellphone from '~icons/mdi/cellphone'
import openInNew from '~icons/mdi/open-in-new'
import paperclip from '~icons/mdi/paperclip'
import classes from './AttachFile.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

export type AttachFileAttrs = { draft: AttachmentsDraft }

/**
 * "Datei anhängen" under the words of a form, and the hint behind it: Gradido stores no files,
 * SwissTransfer carries them -- three steps, what the service is, and the way there. With the hint
 * the field comes that takes the link.
 */
export class AttachFile implements m.ClassComponent<AttachFileAttrs> {
  #open = false

  #hint() {
    const close = () => {
      this.#open = false
    }
    return m(
      Modal,
      {
        label: t('chatThread.fileTitle'),
        centered: true,
        'data-test': 'chat-compose-file-hint',
        onclose: close,
        footer: [
          m(
            'button.btn.btn-md.btn-secondary',
            { type: 'button', 'data-test': 'chat-compose-file-close', onclick: close },
            t('form.close'),
          ),
          // a link: a click with a key held or "copy link" work as on any other
          m(
            'a.btn.btn-md.btn-gradido',
            {
              href: SWISSTRANSFER_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
              'data-test': 'chat-compose-file-open',
              onclick: close,
            },
            `${t('chatThread.fileOpen')} `,
            icon(openInNew, { class: classes['chat-compose-file-open-icon'] }),
          ),
        ],
      },
      m('p.h5.mb-2', { 'data-test': 'chat-compose-file-title' }, t('chatThread.fileTitle')),
      m('p.mb-0', t('chatThread.fileIntro')),
      m(
        'ol',
        { class: classes['chat-compose-file-steps'], 'data-test': 'chat-compose-file-steps' },
        m('li', t('chatThread.fileStep1')),
        m('li', t('chatThread.fileStep2')),
        m('li', t('fileTransfer.stepField')),
      ),
      m(
        'p.small.text-muted.mb-0',
        { 'data-test': 'chat-compose-file-about' },
        t('chatThread.fileAbout'),
      ),
      // on a phone or a tablet the app is the short way
      !isComputer() &&
        m(
          'p.small',
          { class: classes['chat-compose-file-tip'], 'data-test': 'chat-compose-file-tip' },
          icon(cellphone, { class: classes['chat-compose-file-tip-icon'] }),
          m('span', t('chatThread.fileAppTip')),
        ),
    )
  }

  view({ attrs: { draft } }: m.Vnode<AttachFileAttrs>) {
    return m(
      'div',
      m(
        'button.btn.btn-sm.btn-outline-secondary',
        {
          type: 'button',
          'data-test': 'attach-file',
          onclick: () => {
            this.#open = true
            draft.linkShown = true
          },
        },
        icon(paperclip),
        ` ${t('fileTransfer.attach')}`,
      ),
      this.#open && this.#hint(),
    )
  }
}
