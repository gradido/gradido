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

export type AttachFileAttrs = {
  class?: string
  /** the last step of the hint: into the words of the field, where nothing else is said */
  lastStep?: string
  /** the hint was opened */
  onhint?: () => void
}

/**
 * "Datei anhängen" under the field of a message, and the hint behind it: Gradido stores no files,
 * SwissTransfer carries them -- three steps, what the service is, and the way there.
 */
export class AttachFile implements m.ClassComponent<AttachFileAttrs> {
  #open = false

  #hint(lastStep: string) {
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
        m('li', lastStep),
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

  view({ attrs: { class: more, lastStep, onhint } }: m.Vnode<AttachFileAttrs>) {
    return m(
      'div',
      { class: more },
      m(
        'button.btn.btn-sm.btn-outline-secondary',
        {
          type: 'button',
          'data-test': 'attach-file',
          onclick: () => {
            this.#open = true
            onhint?.()
          },
        },
        icon(paperclip),
        ` ${t('fileTransfer.attach')}`,
      ),
      this.#open && this.#hint(lastStep ?? t('fileTransfer.stepText')),
    )
  }
}
