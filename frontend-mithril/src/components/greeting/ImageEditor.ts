// AI-GENERATED — not an architecture reference
import './ImageEditor.css'
import {
  CHAT_IMAGE_CATCH_STEPS,
  caughtFramedSliderSteps,
  chatImageCut,
  chatImageZoomMin,
  drawChatImageCut,
  framedSliderOfZoom,
  framedSliderRange,
  mirrorChatImage,
  panChatImage,
  turnChatImage,
  zoomChatImageInFrame,
  zoomOfFramedSlider,
  zoomStoppingAtFrameFill,
} from '@frontend/utils/chatImageEdit'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import turnIcon from '~icons/bi/arrow-clockwise'
import mirrorIcon from '~icons/bi/symmetry-vertical'

/** A picture as `openChatImage` gives it. */
export type PictureSource = { image: CanvasImageSource; width: number; height: number }

/** How it is cut: `chatImageEdit.js`, here always into a frame of a fixed side ratio. */
export type PictureEdit = {
  turn: number
  mirrored: boolean
  shape: string
  zoom: number
  panX: number
  panY: number
  frame: number
  ground: string
}

export type ImageEditorAttrs = {
  source: PictureSource
  edit: PictureEdit
  ondone: (edit: PictureEdit) => void
  onclose: () => void
}

// the room around the frame, in CSS pixels
const MARGIN = 18
// what an arrow key moves, of the frame's width; what + and - zoom
const KEY_STEP = 0.05
const KEY_ZOOM = 0.25
// how long the picture rests before it is drawn sharp
const SETTLE_MS = 90
// a large photo moves on a smaller copy
const WORKING_SIDE = 1600

function workingCopy({ image, width, height }: PictureSource) {
  const longest = Math.max(width, height)
  if (longest <= WORKING_SIDE) {
    return undefined
  }
  const copy = document.createElement('canvas')
  copy.width = Math.max(1, Math.round((width * WORKING_SIDE) / longest))
  copy.height = Math.max(1, Math.round((height * WORKING_SIDE) / longest))
  const context = copy.getContext('2d')
  if (!context) {
    return undefined
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, copy.width, copy.height)
  return copy
}

/**
 * The window a photo is cut to a frame in: moved with a finger, the mouse or the arrows, zoomed
 * with the slider, the wheel or + and -, turned and mirrored. The frame is always filled: where
 * the photo does not reach, the ground shows. Nothing is sent from here; `ondone` hands the cut.
 */
export class ImageEditor implements m.ClassComponent<ImageEditorAttrs> {
  #draft!: PictureEdit
  #source!: PictureSource
  #working?: HTMLCanvasElement
  #stage?: HTMLElement
  #canvas?: HTMLCanvasElement
  #size = { width: 0, height: 0 }
  #observer?: ResizeObserver
  #settleTimer?: ReturnType<typeof setTimeout>
  #drag?: { x: number; y: number; edit: PictureEdit; scale: number }
  // the slider was taken hold of far from "fills the frame": it does not catch there
  #cameFromOutside = false

  oninit({ attrs: { source, edit } }: m.Vnode<ImageEditorAttrs>) {
    this.#source = source
    this.#draft = edit
    this.#working = workingCopy(source)
  }

  onremove() {
    this.#observer?.disconnect()
    clearTimeout(this.#settleTimer)
  }

  #set(edit: PictureEdit) {
    this.#draft = edit
    this.#paint(true)
    clearTimeout(this.#settleTimer)
    this.#settleTimer = setTimeout(() => this.#paint(false), SETTLE_MS)
  }

  #zoomMin() {
    return chatImageZoomMin(this.#source.width, this.#source.height, this.#draft)
  }

  #frame() {
    const { width, height } = this.#size
    if (!width || !height) {
      return { x: 0, y: 0, width: 0, height: 0 }
    }
    const { aspect } = chatImageCut(this.#source.width, this.#source.height, this.#draft)
    const frameWidth = Math.min(
      Math.max(1, width - 2 * MARGIN),
      Math.max(1, height - 2 * MARGIN) * aspect,
    )
    const frameHeight = frameWidth / aspect
    return {
      x: (width - frameWidth) / 2,
      y: (height - frameHeight) / 2,
      width: frameWidth,
      height: frameHeight,
    }
  }

  // screen pixels to one pixel of the photo
  #scale() {
    const cut = chatImageCut(this.#source.width, this.#source.height, this.#draft)
    return this.#frame().width / cut.width
  }

  #paint(fast: boolean) {
    const surface = this.#canvas
    const { width, height } = this.#size
    if (!surface || !width || !height) {
      return
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    surface.width = Math.round(width * ratio)
    surface.height = Math.round(height * ratio)
    const context = surface.getContext('2d')
    if (!context) {
      return
    }
    context.imageSmoothingQuality = fast ? 'low' : 'high'
    const frame = this.#frame()
    const target = {
      x: frame.x * ratio,
      y: frame.y * ratio,
      width: frame.width * ratio,
      height: frame.height * ratio,
    }
    context.fillStyle = this.#draft.ground
    context.fillRect(target.x, target.y, target.width, target.height)
    const { image, width: sourceWidth, height: sourceHeight } = this.#source
    drawChatImageCut(
      context,
      fast && this.#working ? this.#working : image,
      sourceWidth,
      sourceHeight,
      this.#draft,
      target,
    )
  }

  #measure() {
    const stage = this.#stage
    if (
      stage &&
      (stage.clientWidth !== this.#size.width || stage.clientHeight !== this.#size.height)
    ) {
      this.#size = { width: stage.clientWidth, height: stage.clientHeight }
      this.#paint(false)
      m.redraw()
    }
  }

  #zoomed(zoom: number) {
    return zoomChatImageInFrame(this.#draft, this.#source.width, this.#source.height, zoom)
  }

  // the wheel and the keys stop once at "fills the frame", where the ground would begin to show
  #stepped(zoom: number) {
    return this.#zoomed(zoomStoppingAtFrameFill(this.#draft.zoom, zoom))
  }

  #moved(from: PictureEdit, dx: number, dy: number, scale = this.#scale()) {
    return scale
      ? panChatImage(from, this.#source.width, this.#source.height, -dx / scale, -dy / scale)
      : from
  }

  #onkey(event: KeyboardEvent) {
    const step = this.#frame().width * KEY_STEP
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (moves[event.key]) {
      this.#set(this.#moved(this.#draft, ...moves[event.key]))
    } else if (event.key === '+' || event.key === '=') {
      this.#set(this.#stepped(this.#draft.zoom + KEY_ZOOM))
    } else if (event.key === '-') {
      this.#set(this.#stepped(this.#draft.zoom - KEY_ZOOM))
    } else {
      return
    }
    event.preventDefault()
  }

  view({ attrs: { ondone, onclose } }: m.Vnode<ImageEditorAttrs>) {
    const frame = this.#frame()
    const zoomMin = this.#zoomMin()
    const sliderSteps = framedSliderOfZoom(this.#draft.zoom, zoomMin)
    return m(
      Modal,
      {
        label: t('chatThread.imageEdit'),
        onclose,
        centered: true,
        fullscreen: 'sm',
        contentClass: 'chat-image-editor-content',
        bodyClass: 'chat-image-editor-body',
        'data-test': 'chat-image-editor',
      },
      m(
        '.chat-image-editor',
        m(
          '.chat-image-editor-bar',
          m(
            'button.chat-image-editor-cancel',
            { type: 'button', 'data-test': 'chat-image-editor-cancel', onclick: onclose },
            t('form.cancel'),
          ),
          m('span.chat-image-editor-title', t('chatThread.imageEdit')),
          m(
            'button.chat-image-editor-done',
            {
              type: 'button',
              autofocus: true,
              'data-test': 'chat-image-editor-done',
              onclick: () => {
                ondone(this.#draft)
                onclose()
              },
            },
            t('chatThread.imageEditDone'),
          ),
        ),
        m(
          '.chat-image-editor-stage',
          {
            class: this.#drag ? 'is-dragging' : undefined,
            tabindex: 0,
            role: 'group',
            'aria-label': t('chatThread.imageStage'),
            'data-test': 'chat-image-editor-stage',
            oncreate: ({ dom }: m.VnodeDOM) => {
              this.#stage = dom as HTMLElement
              this.#observer = new ResizeObserver(() => this.#measure())
              this.#observer.observe(dom)
            },
            onpointerdown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
              if (event.pointerType === 'mouse' && event.button !== 0) {
                return
              }
              event.currentTarget.setPointerCapture?.(event.pointerId)
              this.#drag = {
                x: event.clientX,
                y: event.clientY,
                edit: this.#draft,
                scale: this.#scale(),
              }
            },
            onpointermove: (event: PointerEvent) => {
              const drag = this.#drag
              if (drag) {
                this.#set(
                  this.#moved(
                    drag.edit,
                    event.clientX - drag.x,
                    event.clientY - drag.y,
                    drag.scale,
                  ),
                )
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
              this.#set(this.#stepped(this.#draft.zoom - event.deltaY * 0.002))
            },
            onkeydown: (event: KeyboardEvent) => this.#onkey(event),
          },
          m('canvas.chat-image-editor-canvas', {
            'aria-hidden': 'true',
            oncreate: ({ dom }: m.VnodeDOM) => {
              this.#canvas = dom as HTMLCanvasElement
            },
          }),
          m('.chat-image-editor-frame', {
            'aria-hidden': 'true',
            style: {
              left: `${frame.x}px`,
              top: `${frame.y}px`,
              width: `${frame.width}px`,
              height: `${frame.height}px`,
            },
          }),
        ),
        m(
          '.chat-image-editor-controls',
          m(
            'label.chat-image-editor-size',
            m('span', t('chatThread.imageZoom')),
            m('input', {
              type: 'range',
              ...framedSliderRange(zoomMin),
              step: 1,
              value: sliderSteps,
              'data-test': 'chat-image-editor-zoom',
              onpointerdown: () => {
                this.#cameFromOutside = Math.abs(sliderSteps) > CHAT_IMAGE_CATCH_STEPS
              },
              onkeydown: () => {
                this.#cameFromOutside = Math.abs(sliderSteps) > CHAT_IMAGE_CATCH_STEPS
              },
              oninput: (event: Event & { currentTarget: HTMLInputElement }) => {
                const asked = Number(event.currentTarget.value)
                const steps = Number.isFinite(asked) ? asked : 0
                if (Math.abs(steps) > CHAT_IMAGE_CATCH_STEPS) {
                  this.#cameFromOutside = true
                }
                this.#set(
                  this.#zoomed(
                    zoomOfFramedSlider(
                      caughtFramedSliderSteps(steps, this.#cameFromOutside),
                      zoomMin,
                    ),
                  ),
                )
              },
            }),
          ),
          m(
            '.chat-image-editor-tools',
            m(
              'button.chat-image-editor-tool',
              {
                type: 'button',
                'data-test': 'chat-image-editor-turn',
                onclick: () => this.#set(turnChatImage(this.#draft)),
              },
              icon(turnIcon, { class: 'chat-image-editor-tool-icon' }),
              t('chatThread.imageTurn'),
            ),
            m(
              'button.chat-image-editor-tool',
              {
                type: 'button',
                'aria-pressed': String(this.#draft.mirrored),
                'data-test': 'chat-image-editor-mirror',
                onclick: () => this.#set(mirrorChatImage(this.#draft)),
              },
              icon(mirrorIcon, { class: 'chat-image-editor-tool-icon' }),
              t('chatThread.imageMirror'),
            ),
          ),
        ),
      ),
    )
  }
}
