// AI-GENERATED — not an architecture reference
import { isComputer } from '@frontend/utils/isComputer'
import m from 'mithril'
import { SWISSTRANSFER_URL } from 'shared/browser'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import camera from '~icons/mdi/camera'
import cellphone from '~icons/mdi/cellphone'
import fileDocument from '~icons/mdi/file-document'
import image from '~icons/mdi/image'
import openInNew from '~icons/mdi/open-in-new'
import paperclip from '~icons/mdi/paperclip'
import classes from './AttachMenu.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

// a list shows the menu in each of its threads
let lastId = 0

export type AttachMenuAttrs = { draft: AttachmentsDraft }

/**
 * The paperclip beside the field of a form, and the small menu above it, as in the chat: a picture,
 * a file, and on a phone or a tablet a photo of its camera first. Behind "Datei" the hint to
 * SwissTransfer, which carries the files Gradido does not store -- three steps, what the service is,
 * and the way there. With the hint the field comes that takes the link.
 *
 * The menu closes when an entry is chosen, on Escape and as the press or the focus goes elsewhere.
 */
export class AttachMenu implements m.ClassComponent<AttachMenuAttrs> {
  #open = false
  #hintOpen = false
  // asked as the menu opens, and kept: the camera's field has to stay while the camera is open
  #offersCamera = false
  #area!: HTMLElement
  readonly #menuId = `attach-menu-${++lastId}`

  readonly #onpointerdown = (event: Event) => {
    if (this.#open && !this.#area.contains(event.target as Node)) {
      this.#open = false
      m.redraw()
    }
  }

  oncreate({ dom }: m.VnodeDOM<AttachMenuAttrs>) {
    this.#area = dom as HTMLElement
    document.addEventListener('pointerdown', this.#onpointerdown, true)
  }

  onremove() {
    document.removeEventListener('pointerdown', this.#onpointerdown, true)
  }

  #close() {
    this.#open = false
    this.#area.querySelector('button')?.focus({ preventScroll: true })
  }

  #toggle(draft: AttachmentsDraft) {
    if (this.#open) {
      return this.#close()
    }
    draft.problem = ''
    this.#offersCamera = !isComputer()
    this.#open = true
    // shown first: what is hidden takes no focus
    m.redraw.sync()
    this.#area.querySelector('input')?.focus({ preventScroll: true })
  }

  #hint() {
    const close = () => {
      this.#hintOpen = false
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

  #words(sign: string, label: string, hint: string) {
    return [
      icon(sign, { class: classes.icon }),
      m(
        'span',
        { class: classes.words },
        m('span', { class: classes.label }, label),
        m('span', { class: classes.hint }, hint),
      ),
    ]
  }

  // a label for a field hidden from the eye only: the keyboard and an embedded frame reach it
  #pick(draft: AttachmentsDraft, test: string, words: m.Children, capture?: string) {
    const id = `${this.#menuId}-${test}`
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
            this.#close()
            m.redraw()
          }),
        onchange: (event: Event & { target: HTMLInputElement }) => {
          const file = event.target.files?.[0]
          // the same file chosen again is a change again
          event.target.value = ''
          if (file) {
            draft.open(file)
          }
        },
      }),
      m('label', { for: id, class: classes.item }, words),
    ]
  }

  view({ attrs: { draft } }: m.Vnode<AttachMenuAttrs>) {
    return m(
      'div',
      {
        class: classes.area,
        onkeydown: (event: KeyboardEvent) => {
          if (this.#open && event.key === 'Escape') {
            event.stopPropagation()
            event.preventDefault()
            this.#close()
          }
        },
        // a picture pasted from the menu, which the form takes: the menu has done its work
        onpaste: () => {
          if (this.#open) {
            this.#close()
          }
        },
        // A press on a label takes the focus nowhere, or to a parent that takes one: not leaving.
        onfocusout: ({ relatedTarget }: FocusEvent & { relatedTarget: Node | null }) => {
          if (
            relatedTarget &&
            !relatedTarget.contains(this.#area) &&
            !this.#area.contains(relatedTarget)
          ) {
            this.#open = false
          }
        },
      },
      m(
        'button',
        {
          type: 'button',
          class: `${classes.clip} ${this.#open || this.#hintOpen ? classes['is-open'] : ''}`,
          disabled: draft.held,
          'aria-label': t('chatThread.attach'),
          title: t('chatThread.attach'),
          'aria-expanded': String(this.#open),
          'aria-controls': this.#menuId,
          'data-test': 'chat-compose-attach',
          onclick: () => this.#toggle(draft),
        },
        icon(paperclip, { class: classes['clip-icon'] }),
      ),
      // hidden while closed, not taken out: a field taken out under the device's open picker never
      // hears what was chosen
      m(
        'div',
        {
          id: this.#menuId,
          class: `${classes.menu} ${this.#open ? classes['is-open'] : ''}`,
          role: 'group',
          'aria-label': t('chatThread.attach'),
          'data-test': 'chat-compose-menu',
        },
        this.#offersCamera &&
          this.#pick(
            draft,
            'chat-compose-camera-field',
            this.#words(camera, t('chatThread.attachCamera'), t('chatThread.attachCameraHint')),
            'environment',
          ),
        this.#pick(
          draft,
          'chat-compose-picker',
          this.#words(image, t('chatThread.attachImage'), t('chatThread.attachImageHint')),
        ),
        m(
          'button',
          {
            type: 'button',
            class: classes.item,
            'data-test': 'chat-compose-file',
            onclick: () => {
              // the hint hands the focus back to where it was
              this.#close()
              this.#hintOpen = true
              draft.linkShown = true
            },
          },
          this.#words(fileDocument, t('chatThread.attachFile'), t('chatThread.attachFileHint')),
        ),
      ),
      this.#hintOpen && this.#hint(),
    )
  }
}
