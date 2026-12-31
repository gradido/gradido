// AI-GENERATED — not an architecture reference
import m, { type Children, type ClassComponent, type Vnode, type VnodeDOM } from 'mithril'
import { SWISSTRANSFER_URL } from 'shared/browser'
import { Modal } from '@/components/bootstrap/Modal'
import { icon } from '@/components/icon'
import { t } from '@/i18n'
import { isPhone } from '@/viewport'
import cameraIcon from '~icons/mdi/camera'
import fileIcon from '~icons/mdi/file-document'
import imageIcon from '~icons/mdi/image'
import openInNewIcon from '~icons/mdi/open-in-new'
import paperclipIcon from '~icons/mdi/paperclip'
import classes from './AttachMenu.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

interface Attrs {
  draft: AttachmentsDraft
}

let lastId = 0

/**
 * The paperclip beside the field of a message or a note, and the small menu above it, as in the
 * wallet's chat: a picture, a file, and on a phone or a tablet a photo of its camera first. Behind
 * "Datei" the hint to SwissTransfer, which carries the files Gradido does not store; its link goes
 * into the field that comes with the hint (Attachments).
 *
 * The menu closes when an entry is chosen, on Escape and as the press or the focus goes elsewhere.
 */
export class AttachMenu implements ClassComponent<Attrs> {
  private open = false
  private hintOpen = false
  // asked as the menu opens, and kept: the camera's field has to stay while the camera is open
  private offersCamera = false
  private area!: HTMLElement
  private readonly menuId = `attach-menu-${++lastId}`

  private readonly onpointerdown = (event: Event) => {
    if (this.open && !this.area.contains(event.target as Node)) {
      this.open = false
      m.redraw()
    }
  }

  oncreate({ dom }: VnodeDOM<Attrs>) {
    this.area = dom as HTMLElement
    document.addEventListener('pointerdown', this.onpointerdown, true)
  }

  onremove() {
    document.removeEventListener('pointerdown', this.onpointerdown, true)
  }

  private close() {
    this.open = false
    this.area.querySelector('button')?.focus({ preventScroll: true })
  }

  private toggle(draft: AttachmentsDraft) {
    if (this.open) {
      return this.close()
    }
    draft.problem = ''
    // on a computer `capture` does nothing, and the entry would be a second "Bild"
    this.offersCamera = window.matchMedia('(pointer: coarse)').matches
    this.open = true
    // shown first: what is hidden takes no focus
    m.redraw.sync()
    this.area.querySelector('input')?.focus({ preventScroll: true })
  }

  private hint() {
    const close = () => {
      this.hintOpen = false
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

  private words(sign: string, label: string, hint: string) {
    return [
      icon(sign, { class: classes.icon, 'aria-hidden': 'true' }),
      m('span', { class: classes.words }, [
        m('span', { class: classes.label }, label),
        m('span', { class: classes.hint }, hint),
      ]),
    ]
  }

  // a label for a field hidden from the eye only: the keyboard reaches it
  private pick(draft: AttachmentsDraft, test: string, words: Children, capture?: string) {
    const id = `${this.menuId}-${test}`
    return [
      m('input.visually-hidden', {
        id,
        class: classes.picker,
        type: 'file',
        accept: 'image/*',
        capture,
        'data-test': test,
        // the device's picker opens after the click, from a field still shown
        onclick: () =>
          setTimeout(() => {
            this.close()
            m.redraw()
          }),
        onchange: (event: Event) => {
          const field = event.target as HTMLInputElement
          const file = field.files?.[0]
          // the same file chosen again is a change again
          field.value = ''
          if (file) {
            draft.open(file)
          }
        },
      }),
      m('label', { for: id, class: classes.item }, words),
    ]
  }

  view({ attrs: { draft } }: Vnode<Attrs>) {
    return m(
      'div',
      {
        class: classes.area,
        onkeydown: (event: KeyboardEvent) => {
          if (this.open && event.key === 'Escape') {
            event.stopPropagation()
            event.preventDefault()
            this.close()
          }
        },
        // a picture pasted from the menu, which the form takes: the menu has done its work
        onpaste: () => {
          if (this.open) {
            this.close()
          }
        },
        // A press on a label takes the focus nowhere, or to a parent that takes one: not leaving.
        onfocusout: ({ relatedTarget }: FocusEvent & { relatedTarget: Node | null }) => {
          if (
            relatedTarget &&
            !relatedTarget.contains(this.area) &&
            !this.area.contains(relatedTarget)
          ) {
            this.open = false
          }
        },
      },
      [
        m(
          'button',
          {
            type: 'button',
            class: `${classes.clip} ${this.open || this.hintOpen ? classes['is-open'] : ''}`,
            disabled: draft.held,
            'aria-label': t('attach.title'),
            title: t('attach.title'),
            'aria-expanded': String(this.open),
            'aria-controls': this.menuId,
            'data-test': 'attach',
            onclick: () => this.toggle(draft),
          },
          icon(paperclipIcon, { class: classes['clip-icon'], 'aria-hidden': 'true' }),
        ),
        // hidden while closed, not taken out: a field taken out under the device's open picker
        // never hears what was chosen
        m(
          'div',
          {
            id: this.menuId,
            class: `${classes.menu} ${this.open ? classes['is-open'] : ''}`,
            role: 'group',
            'aria-label': t('attach.title'),
            'data-test': 'attach-menu',
          },
          [
            this.offersCamera
              ? this.pick(
                  draft,
                  'attach-camera',
                  this.words(cameraIcon, t('attach.camera'), t('attach.cameraHint')),
                  'environment',
                )
              : null,
            this.pick(
              draft,
              'attach-picture',
              this.words(imageIcon, t('attach.picture'), t('attach.pictureHint')),
            ),
            m(
              'button',
              {
                type: 'button',
                class: classes.item,
                'data-test': 'attach-file',
                onclick: () => {
                  // the hint hands the focus back to where it was
                  this.close()
                  this.hintOpen = true
                  draft.linkShown = true
                },
              },
              this.words(fileIcon, t('attach.file'), t('attach.fileHint')),
            ),
          ],
        ),
        this.hintOpen ? this.hint() : null,
      ],
    )
  }
}
