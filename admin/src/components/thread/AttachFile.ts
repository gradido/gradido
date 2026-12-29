// AI-GENERATED — not an architecture reference
import m, { type ClassComponent, type Vnode } from 'mithril'
import { SWISSTRANSFER_URL } from 'shared/browser'
import { Modal } from '@/components/bootstrap/Modal'
import { icon } from '@/components/icon'
import { t } from '@/i18n'
import { isPhone } from '@/viewport'
import openInNewIcon from '~icons/mdi/open-in-new'
import paperclipIcon from '~icons/mdi/paperclip'
import type { AttachmentsDraft } from './AttachmentsDraft'

interface Attrs {
  draft: AttachmentsDraft
}

/**
 * "Datei anhängen", and the hint behind it, as in the wallet: Gradido stores no files, SwissTransfer
 * carries them, and its link goes into the field the button shows (Attachments).
 */
export class AttachFile implements ClassComponent<Attrs> {
  private open = false

  private hint() {
    const close = () => {
      this.open = false
    }
    return m(
      Modal,
      {
        title: t('fileTransfer.title'),
        label: t('fileTransfer.title'),
        centered: true,
        onclose: close,
        footer: [
          m('button.btn.btn-md.btn-secondary', { type: 'button', onclick: close }, t('close')),
          // a link: a click with a key held or "copy link" work as on any other
          m(
            'a.btn.btn-md.btn-primary',
            {
              href: SWISSTRANSFER_URL,
              target: '_blank',
              rel: 'noopener noreferrer',
              'data-test': 'file-hint-open',
              onclick: close,
            },
            [
              `${t('fileTransfer.open')} `,
              icon(openInNewIcon, { class: 'ms-1', 'aria-hidden': 'true' }),
            ],
          ),
        ],
      },
      [
        m('p', t('fileTransfer.intro')),
        m('ol', { 'data-test': 'file-hint-steps' }, [
          m('li', t('fileTransfer.step1')),
          m('li', t('fileTransfer.step2')),
          m('li', t('fileTransfer.step3')),
        ]),
        m('p.small.text-muted.mb-0', t('fileTransfer.about')),
        // on a phone the app is the short way
        isPhone() ? m('p.small.mt-3.mb-0', t('fileTransfer.appTip')) : null,
      ],
    )
  }

  view({ attrs: { draft } }: Vnode<Attrs>) {
    return m('div', [
      m(
        'button.btn.btn-sm.btn-outline-secondary',
        {
          type: 'button',
          disabled: draft.held,
          'data-test': 'attach-file',
          onclick: () => {
            this.open = true
            draft.linkShown = true
          },
        },
        [icon(paperclipIcon, { 'aria-hidden': 'true' }), ` ${t('fileTransfer.attach')}`],
      ),
      this.open ? this.hint() : null,
    ])
  }
}
