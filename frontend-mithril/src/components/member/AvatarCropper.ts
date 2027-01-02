// AI-GENERATED — not an architecture reference
import {
  AVATAR_FULL_SIZE,
  AVATAR_FULL_TARGET_BYTES,
  AVATAR_SMALL_SIZE,
  AVATAR_SMALL_TARGET_BYTES,
  AVATAR_SOURCE_MAX_BYTES,
  AVATAR_SOURCE_MAX_MB,
  encodeUnderTarget,
  isHeicFileName,
} from '@frontend/utils/avatarImage'
import { CHAT_IMAGE_UNEDITED, mirrorChatImage, turnChatImage } from '@frontend/utils/chatImageEdit'
import { pastedImage } from '@frontend/utils/pastedImage'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import {
  drawCut,
  ImageCutter,
  ImageZoomSlider,
  type PictureEdit,
  type PictureSource,
} from '@/components/ui/ImageCutter'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import rotateIcon from '~icons/bi/arrow-clockwise'
import imageIcon from '~icons/bi/image'
import mirrorIcon from '~icons/bi/symmetry-vertical'
import classes from './AvatarCropper.module.css'

// a square without a frame of its own: at its smallest it fills the square, no ground shows; white
// under a JPEG all the same
const AVATAR_EDIT: PictureEdit = { ...CHAT_IMAGE_UNEDITED, shape: 'square', ground: '#ffffff' }

export type CroppedPicture = { small: string; full: string }

export type AvatarCropperAttrs = {
  /** the member shows a picture now: it can be taken away */
  hasAvatar: boolean
  save: (picture: CroppedPicture) => Promise<unknown>
  remove: () => Promise<unknown>
  onclose: () => void
}

/**
 * The window that sets the member's picture: one chosen, taken with the camera, dropped or
 * pasted, moved and zoomed in a round frame, turned and mirrored. What is sent is made of the
 * picture itself, not of the preview: one square in two sizes, each under its limit.
 */
export class AvatarCropper implements m.ClassComponent<AvatarCropperAttrs> {
  #source?: PictureSource
  #edit = AVATAR_EDIT
  #fileBytes = 0
  #error = ''
  #measure = ''
  #askingRemove = false
  // while the server stores or removes the picture the window stays: closed and opened anew
  // meanwhile, the answer would close the new one
  #busy = false
  // counts the pictures chosen and refused: a large one read late does not replace a later choice
  #reading = 0

  readonly #onpaste = (event: ClipboardEvent) => {
    const file = pastedImage(event)
    if (event.defaultPrevented || this.#askingRemove || !file) {
      return
    }
    event.preventDefault()
    this.#read(file)
  }

  oncreate() {
    document.addEventListener('paste', this.#onpaste)
  }

  onremove() {
    document.removeEventListener('paste', this.#onpaste)
  }

  #fail(message: string) {
    this.#reading++
    this.#source = undefined
    this.#measure = ''
    this.#error = message
  }

  #read(file: File) {
    if (file.size > AVATAR_SOURCE_MAX_BYTES) {
      return this.#fail(t('avatar.error-too-large', { limit: AVATAR_SOURCE_MAX_MB }))
    }
    const reading = ++this.#reading
    const chosenLater = () => reading !== this.#reading
    const reader = new FileReader()
    reader.onload = () => {
      if (chosenLater()) {
        return
      }
      const image = new Image()
      image.onerror = () => {
        if (chosenLater()) {
          return
        }
        this.#fail(isHeicFileName(file.name) ? t('avatar.error-heic') : t('avatar.error-format'))
        m.redraw()
      }
      image.onload = () => {
        if (chosenLater()) {
          return
        }
        this.#source = { image, width: image.naturalWidth, height: image.naturalHeight }
        this.#edit = AVATAR_EDIT
        this.#fileBytes = file.size
        this.#error = ''
        this.#settle()
        m.redraw()
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  // as the picture stands now, the moment after a move as well
  #settle() {
    this.#measure = t('avatar.measure', {
      source: Math.round(this.#fileBytes / 1024),
      result: Math.round(this.#encode().bytes / 1024),
    })
  }

  // the two pictures to send, made of the picture itself: the preview is drawn the same way
  #encode() {
    const full = encodeUnderTarget(this.#square(AVATAR_FULL_SIZE), AVATAR_FULL_TARGET_BYTES)
    const small = encodeUnderTarget(this.#square(AVATAR_SMALL_SIZE), AVATAR_SMALL_TARGET_BYTES)
    return {
      picture: { small: small.base64, full: full.base64 },
      bytes: full.bytes + small.bytes,
    }
  }

  #square(size: number) {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (context && this.#source) {
      context.imageSmoothingQuality = 'high'
      drawCut(context, this.#source, this.#edit, { x: 0, y: 0, width: size, height: size })
    }
    return canvas
  }

  #frame() {
    const source = this.#source
    return m(
      'div',
      {
        ondragover: (event: DragEvent) => event.preventDefault(),
        ondrop: (event: DragEvent) => {
          event.preventDefault()
          const file = event.dataTransfer?.files[0]
          if (file?.type.startsWith('image/')) {
            this.#read(file)
          } else {
            this.#fail(t('avatar.error-format'))
          }
        },
      },
      source
        ? m(ImageCutter, {
            source,
            edit: this.#edit,
            onedit: (edit) => {
              this.#edit = edit
            },
            onsettle: () => {
              this.#settle()
              m.redraw()
            },
            class: 'avatar-frame',
            frameClass: 'avatar-mask',
            label: t('avatar.frame'),
          })
        : m(
            '.avatar-frame',
            m(
              '.avatar-placeholder',
              icon(imageIcon, { class: 'avatar-placeholder-icon' }),
              t('avatar.pick-hint'),
            ),
            this.#error && m('.avatar-error', this.#error),
          ),
    )
  }

  // a file field inside its label: the label opens it, the keyboard reaches it
  #fileButton(text: string, capture?: string) {
    return m(
      'label.btn.btn-outline-success',
      m('input.visually-hidden', {
        type: 'file',
        accept: 'image/*',
        capture,
        onchange: (event: Event & { target: HTMLInputElement }) => {
          const file = event.target.files?.[0]
          if (file) {
            this.#read(file)
          }
        },
      }),
      text,
    )
  }

  async #waitFor(action: Promise<unknown>) {
    this.#busy = true
    try {
      await action
    } finally {
      this.#busy = false
    }
  }

  view({ attrs: { hasAvatar, save, remove, onclose } }: m.Vnode<AvatarCropperAttrs>) {
    const busy = this.#busy
    return m(
      Modal,
      {
        title: hasAvatar ? t('avatar.change') : t('avatar.set'),
        onclose,
        headerClose: !busy,
        noCloseOnEscape: busy,
        noCloseBeside: busy,
        footer: this.#askingRemove
          ? [
              m(
                'button.btn.btn-secondary',
                {
                  type: 'button',
                  disabled: busy,
                  onclick: () => {
                    this.#askingRemove = false
                  },
                },
                t('form.cancel'),
              ),
              m(
                BusyButton,
                { class: 'btn-danger', onclick: () => this.#waitFor(remove()) },
                t('avatar.remove-confirm'),
              ),
            ]
          : [
              hasAvatar &&
                m(
                  'button.btn.btn-outline-danger',
                  {
                    type: 'button',
                    disabled: busy,
                    onclick: () => {
                      this.#askingRemove = true
                    },
                  },
                  t('avatar.remove'),
                ),
              m(
                'button.btn.btn-secondary',
                { type: 'button', disabled: busy, onclick: onclose },
                t('form.cancel'),
              ),
              m(
                BusyButton,
                {
                  class: 'btn-success',
                  disabled: !this.#source,
                  onclick: () => this.#waitFor(save(this.#encode().picture)),
                },
                t('avatar.apply'),
              ),
            ],
      },
      this.#askingRemove
        ? m('p.text-center', t('avatar.remove-question'))
        : m('div', { class: classes.avatarCropper }, [
            this.#frame(),
            m(ImageZoomSlider, {
              source: this.#source,
              edit: this.#edit,
              onedit: (edit) => {
                this.#edit = edit
              },
              label: t('avatar.size'),
              class: 'avatar-size',
            }),
            m(
              '.avatar-actions',
              this.#fileButton(t('avatar.choose-image')),
              // the phone's camera app, which has its own switch between front and back; a desk
              // would open the same dialog as the button before
              m('span.avatar-camera', this.#fileButton(t('avatar.take-photo'), 'user')),
            ),
            this.#source &&
              m(
                '.avatar-actions',
                m(
                  'button.btn.btn-outline-secondary',
                  {
                    type: 'button',
                    onclick: () => {
                      this.#edit = turnChatImage(this.#edit)
                    },
                  },
                  icon(rotateIcon, { class: 'avatar-action-icon' }),
                  ` ${t('avatar.rotate')}`,
                ),
                m(
                  'button.btn',
                  {
                    type: 'button',
                    class: this.#edit.mirrored ? 'btn-secondary' : 'btn-outline-secondary',
                    'aria-pressed': String(this.#edit.mirrored),
                    onclick: () => {
                      this.#edit = mirrorChatImage(this.#edit)
                    },
                  },
                  icon(mirrorIcon, { class: 'avatar-action-icon' }),
                  ` ${t('avatar.mirror')}`,
                ),
              ),
            m('.avatar-measure', this.#measure),
          ]),
    )
  }
}
