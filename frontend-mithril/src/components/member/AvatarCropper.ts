// AI-GENERATED — not an architecture reference
import {
  applyCrop,
  avatarCrop,
  centeredOffsets,
  mirroredOffsetX,
  nextRotation,
} from '@frontend/utils/avatarGeometry'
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
import { pastedImage } from '@frontend/utils/pastedImage'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import rotateIcon from '~icons/bi/arrow-clockwise'
import imageIcon from '~icons/bi/image'
import mirrorIcon from '~icons/bi/symmetry-vertical'
import classes from './AvatarCropper.module.css'

// the square the picture is chosen in, in CSS pixels
const FRAME = 280
// the preview in device pixels, at most two to one: sharp, and quick enough to draw while it moves
const PREVIEW_SIZE = Math.round(FRAME * Math.min(2, window.devicePixelRatio || 1))
// how long the picture rests before the two to send are made of it
const SETTLE_MS = 90
const MAX_ZOOM = 4
// how far an arrow key moves the picture, in CSS pixels
const KEY_STEP = 10
const KEY_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
}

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
  #image?: HTMLImageElement
  // a smaller copy to draw from while the picture moves, where it is larger than the preview
  #working?: HTMLCanvasElement
  #preview?: HTMLCanvasElement
  #fileBytes = 0
  #rotation = 0
  #mirrored = false
  #zoom = 1
  #offsetX = 0
  #offsetY = 0
  #drag?: { x: number; y: number; offsetX: number; offsetY: number }
  #settleTimer?: ReturnType<typeof setTimeout>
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
    clearTimeout(this.#settleTimer)
  }

  #fail(message: string) {
    this.#reading++
    clearTimeout(this.#settleTimer)
    this.#image = undefined
    this.#working = undefined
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
        this.#image = image
        this.#working = workingCopy(image)
        this.#fileBytes = file.size
        this.#error = ''
        this.#rotation = 0
        this.#mirrored = false
        this.#zoom = 1
        this.#recenter()
        this.#settle()
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  }

  #geometry(outputSize: number) {
    const image = this.#image
    return avatarCrop({
      sourceWidth: image?.naturalWidth,
      sourceHeight: image?.naturalHeight,
      rotation: this.#rotation,
      mirrored: this.#mirrored,
      zoom: this.#zoom,
      offsetX: this.#offsetX,
      offsetY: this.#offsetY,
      frame: FRAME,
      outputSize,
    })
  }

  #recenter() {
    ;({ offsetX: this.#offsetX, offsetY: this.#offsetY } = centeredOffsets({
      sourceWidth: this.#image?.naturalWidth,
      sourceHeight: this.#image?.naturalHeight,
      rotation: this.#rotation,
      zoom: this.#zoom,
      frame: FRAME,
    }))
  }

  // `fast` from the smaller copy, while the picture moves
  #paint(fast = false) {
    if (!this.#image || !this.#preview) {
      return
    }
    const geometry = this.#geometry(PREVIEW_SIZE)
    // kept inside the frame: the picture covers it whatever was dragged
    this.#offsetX = geometry.offsetX
    this.#offsetY = geometry.offsetY
    const from = fast && this.#working ? this.#working : this.#image
    applyCrop(this.#preview.getContext('2d'), from, geometry, PREVIEW_SIZE, false)
  }

  #moved() {
    this.#paint(true)
    clearTimeout(this.#settleTimer)
    this.#settleTimer = setTimeout(() => this.#settle(), SETTLE_MS)
  }

  // the preview at its best, and how much would be sent
  #settle() {
    if (!this.#image) {
      return
    }
    this.#paint()
    this.#measure = t('avatar.measure', {
      source: Math.round(this.#fileBytes / 1024),
      result: Math.round(this.#encode().bytes / 1024),
    })
    m.redraw()
  }

  // the two pictures to send, made of the picture itself as it stands now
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
    applyCrop(canvas.getContext('2d'), this.#image, this.#geometry(size), size)
    return canvas
  }

  // zoomed around the middle of the frame
  #zoomTo(zoom: number) {
    const factor = zoom / this.#zoom
    this.#offsetX = FRAME / 2 - (FRAME / 2 - this.#offsetX) * factor
    this.#offsetY = FRAME / 2 - (FRAME / 2 - this.#offsetY) * factor
    this.#zoom = zoom
    this.#moved()
  }

  #rotate() {
    this.#rotation = nextRotation(this.#rotation)
    this.#zoom = 1
    this.#recenter()
    this.#moved()
  }

  #mirror() {
    this.#offsetX = mirroredOffsetX({
      sourceWidth: this.#image?.naturalWidth,
      sourceHeight: this.#image?.naturalHeight,
      rotation: this.#rotation,
      zoom: this.#zoom,
      offsetX: this.#offsetX,
      frame: FRAME,
    })
    this.#mirrored = !this.#mirrored
    this.#moved()
  }

  #frame() {
    const image = this.#image
    return m(
      '.avatar-frame',
      {
        class: this.#drag ? 'is-dragging' : '',
        style: { '--frame-size': `${FRAME}px` },
        // moved with the arrow keys as well: not everybody can drag
        ...(image && { tabindex: 0, role: 'group', 'aria-label': t('avatar.frame') }),
        onkeydown: (event: KeyboardEvent & { redraw?: boolean }) => {
          event.redraw = false
          const move = KEY_MOVES[event.key]
          if (image && move) {
            event.preventDefault()
            this.#offsetX += move[0]
            this.#offsetY += move[1]
            this.#moved()
          }
        },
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
        onpointerdown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
          if (!image) {
            return
          }
          event.currentTarget.setPointerCapture(event.pointerId)
          this.#drag = {
            x: event.clientX,
            y: event.clientY,
            offsetX: this.#offsetX,
            offsetY: this.#offsetY,
          }
        },
        onpointermove: (event: PointerEvent & { redraw?: boolean }) => {
          // drawn on the canvas, nothing else changes
          event.redraw = false
          if (this.#drag) {
            this.#offsetX = this.#drag.offsetX + event.clientX - this.#drag.x
            this.#offsetY = this.#drag.offsetY + event.clientY - this.#drag.y
            this.#moved()
          }
        },
        onpointerup: () => {
          this.#drag = undefined
        },
        onpointercancel: () => {
          this.#drag = undefined
        },
        onwheel: (event: WheelEvent) => {
          event.preventDefault()
          if (image) {
            this.#zoomTo(Math.min(MAX_ZOOM, Math.max(1, this.#zoom - event.deltaY * 0.002)))
          }
        },
      },
      // drawn, not placed by CSS: by the same function as the two pictures sent, so the three
      // show one square
      m('canvas.avatar-preview', {
        width: PREVIEW_SIZE,
        height: PREVIEW_SIZE,
        style: { display: image ? undefined : 'none' },
        oncreate: ({ dom }: m.VnodeDOM) => {
          if (dom instanceof HTMLCanvasElement) {
            this.#preview = dom
          }
        },
      }),
      image
        ? m('.avatar-mask')
        : m(
            '.avatar-placeholder',
            icon(imageIcon, { class: 'avatar-placeholder-icon' }),
            t('avatar.pick-hint'),
          ),
      this.#error && m('.avatar-error', this.#error),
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
                  disabled: !this.#image,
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
            m(
              // a label around both: the word names the slider
              'label.avatar-size',
              m('span', t('avatar.size')),
              m('input', {
                type: 'range',
                min: 1,
                max: MAX_ZOOM,
                step: 0.01,
                value: this.#zoom,
                disabled: !this.#image,
                oninput: (event: Event & { target: HTMLInputElement }) =>
                  this.#zoomTo(Number(event.target.value)),
              }),
            ),
            m(
              '.avatar-actions',
              this.#fileButton(t('avatar.choose-image')),
              // the phone's camera app, which has its own switch between front and back; a desk
              // would open the same dialog as the button before
              m('span.avatar-camera', this.#fileButton(t('avatar.take-photo'), 'user')),
            ),
            this.#image &&
              m(
                '.avatar-actions',
                m(
                  'button.btn.btn-outline-secondary',
                  { type: 'button', onclick: () => this.#rotate() },
                  icon(rotateIcon, { class: 'avatar-action-icon' }),
                  ` ${t('avatar.rotate')}`,
                ),
                m(
                  'button.btn',
                  {
                    type: 'button',
                    class: this.#mirrored ? 'btn-secondary' : 'btn-outline-secondary',
                    'aria-pressed': String(this.#mirrored),
                    onclick: () => this.#mirror(),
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

// A copy the length of the preview on its shorter side, where the picture is larger: a photo of
// a phone drawn whole at every move of a finger is what makes the dragging stutter.
function workingCopy(image: HTMLImageElement) {
  const shorter = Math.min(image.naturalWidth, image.naturalHeight)
  if (shorter <= PREVIEW_SIZE) {
    return undefined
  }
  const scale = PREVIEW_SIZE / shorter
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (context) {
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  return canvas
}
