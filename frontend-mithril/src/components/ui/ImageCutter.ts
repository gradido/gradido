// AI-GENERATED — not an architecture reference
import './ImageCutter.css'
import {
  CHAT_IMAGE_CATCH_STEPS,
  type ChatImageEdit,
  caughtFramedSliderSteps,
  chatImageCut,
  chatImageZoomMin,
  drawChatImageCut,
  framedSliderOfZoom,
  framedSliderRange,
  panChatImage,
  zoomChatImageInFrame,
  zoomOfFramedSlider,
  zoomStoppingAtFrameFill,
} from '@frontend/utils/chatImageEdit'
import m from 'mithril'

/** A picture as it was decoded, at its own size. */
export type PictureSource = { image: CanvasImageSource; width: number; height: number }

/** How it is cut (`chatImageEdit.js`): turned, mirrored, zoomed and moved under its frame. */
export type PictureEdit = ChatImageEdit

// what an arrow key moves, of the frame's width; what + and - zoom
const KEY_STEP = 0.05
const KEY_ZOOM = 0.25
// how long the picture rests before it is drawn sharp
const SETTLE_MS = 90
// a large photo moves on a smaller copy: drawn whole at every move of a finger, it stutters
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

function zoomed({ width, height }: PictureSource, edit: PictureEdit, zoom: number) {
  return zoomChatImageInFrame(edit, width, height, zoom)
}

/** The cut drawn into `size`, with its ground under it: what is sent is made by this. */
export function drawCut(
  context: CanvasRenderingContext2D,
  { image, width, height }: PictureSource,
  edit: PictureEdit,
  target: { x: number; y: number; width: number; height: number },
) {
  if (edit.ground) {
    context.fillStyle = edit.ground
    context.fillRect(target.x, target.y, target.width, target.height)
  }
  drawChatImageCut(context, image, width, height, edit, target)
}

export type ImageCutterAttrs = {
  source: PictureSource
  edit: PictureEdit
  /** every move, at once: what is sent the moment after is what is shown */
  onedit: (edit: PictureEdit) => void
  /** once the picture rests */
  onsettle?: (edit: PictureEdit) => void
  /** the room around the frame, in CSS pixels */
  margin?: number
  class: string
  /** the frame over the picture: its border, or the mask around it */
  frameClass: string
  label: string
  'data-test'?: string
}

/**
 * Where a picture is cut to its frame: moved with a finger, the mouse or the arrows, zoomed with
 * the wheel or + and -. It draws the edit it is given and hands each change to `onedit`.
 */
export class ImageCutter implements m.ClassComponent<ImageCutterAttrs> {
  #canvas?: HTMLCanvasElement
  #stage?: Element
  #size = { width: 0, height: 0 }
  #observer?: ResizeObserver
  #settleTimer?: ReturnType<typeof setTimeout>
  // where the pointer went down, the edit then, and where the pointer is now
  #drag?: { x: number; y: number; edit: PictureEdit; scale: number; atX: number; atY: number }
  #working?: { of: PictureSource; copy?: HTMLCanvasElement }
  #painted?: { edit: PictureEdit; source: PictureSource }
  // the latest, for the measure that comes from outside a draw
  #attrs!: ImageCutterAttrs

  oncreate({ dom }: m.VnodeDOM<ImageCutterAttrs>) {
    this.#stage = dom
    this.#observer = new ResizeObserver(() => this.#measure(this.#attrs))
    this.#observer.observe(dom)
  }

  // a new edit is drawn at once from the smaller copy, and sharp once it rests
  onupdate({ attrs }: m.VnodeDOM<ImageCutterAttrs>) {
    // another picture under the same edit is drawn too: the next avatar chosen
    if (attrs.edit === this.#painted?.edit && attrs.source === this.#painted.source) {
      return
    }
    this.#paint(attrs, true)
    clearTimeout(this.#settleTimer)
    this.#settleTimer = setTimeout(() => {
      this.#paint(attrs, false)
      attrs.onsettle?.(attrs.edit)
    }, SETTLE_MS)
  }

  onremove() {
    this.#observer?.disconnect()
    clearTimeout(this.#settleTimer)
  }

  #measure(attrs: ImageCutterAttrs) {
    const stage = this.#stage
    if (
      stage &&
      (stage.clientWidth !== this.#size.width || stage.clientHeight !== this.#size.height)
    ) {
      this.#size = { width: stage.clientWidth, height: stage.clientHeight }
      this.#paint(attrs, false)
      m.redraw()
    }
  }

  #frame({ source, edit, margin = 0 }: ImageCutterAttrs) {
    const { width, height } = this.#size
    if (!width || !height) {
      return { x: 0, y: 0, width: 0, height: 0 }
    }
    const { aspect } = chatImageCut(source.width, source.height, edit)
    const frameWidth = Math.min(
      Math.max(1, width - 2 * margin),
      Math.max(1, height - 2 * margin) * aspect,
    )
    const frameHeight = frameWidth / aspect
    return {
      x: (width - frameWidth) / 2,
      y: (height - frameHeight) / 2,
      width: frameWidth,
      height: frameHeight,
    }
  }

  // screen pixels to one pixel of the picture
  #scale(attrs: ImageCutterAttrs, edit = attrs.edit) {
    const cut = chatImageCut(attrs.source.width, attrs.source.height, edit)
    return this.#frame(attrs).width / cut.width
  }

  #paint(attrs: ImageCutterAttrs, fast: boolean) {
    const surface = this.#canvas
    const { width, height } = this.#size
    if (!surface || !width || !height) {
      return
    }
    this.#painted = { edit: attrs.edit, source: attrs.source }
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    surface.width = Math.round(width * ratio)
    surface.height = Math.round(height * ratio)
    const context = surface.getContext('2d')
    if (!context) {
      return
    }
    if (this.#working?.of !== attrs.source) {
      this.#working = { of: attrs.source, copy: workingCopy(attrs.source) }
    }
    const copy = fast ? this.#working.copy : undefined
    context.imageSmoothingQuality = fast ? 'low' : 'high'
    const frame = this.#frame(attrs)
    drawCut(context, copy ? { ...attrs.source, image: copy } : attrs.source, attrs.edit, {
      x: frame.x * ratio,
      y: frame.y * ratio,
      width: frame.width * ratio,
      height: frame.height * ratio,
    })
  }

  #moved(attrs: ImageCutterAttrs, from: PictureEdit, dx: number, dy: number, scale: number) {
    const { width, height } = attrs.source
    return scale ? panChatImage(from, width, height, -dx / scale, -dy / scale) : from
  }

  // the wheel and the keys stop once at "fills the frame", where the ground would begin to show
  #zoom(attrs: ImageCutterAttrs, zoom: number) {
    const edit = zoomed(attrs.source, attrs.edit, zoomStoppingAtFrameFill(attrs.edit.zoom, zoom))
    // zoomed while the pointer is held: the drag goes on from here, it does not undo the zoom
    const drag = this.#drag
    if (drag) {
      this.#drag = { ...drag, x: drag.atX, y: drag.atY, edit, scale: this.#scale(attrs, edit) }
    }
    attrs.onedit(edit)
  }

  #onkey(attrs: ImageCutterAttrs, event: KeyboardEvent) {
    const step = this.#frame(attrs).width * KEY_STEP
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[event.key]
    if (move) {
      attrs.onedit(this.#moved(attrs, attrs.edit, ...move, this.#scale(attrs)))
    } else if (event.key === '+' || event.key === '=') {
      this.#zoom(attrs, attrs.edit.zoom + KEY_ZOOM)
    } else if (event.key === '-') {
      this.#zoom(attrs, attrs.edit.zoom - KEY_ZOOM)
    } else {
      return
    }
    event.preventDefault()
  }

  view({ attrs }: m.Vnode<ImageCutterAttrs>) {
    this.#attrs = attrs
    const frame = this.#frame(attrs)
    return m(
      'div',
      {
        class: [attrs.class, this.#drag ? 'is-dragging' : ''].join(' '),
        tabindex: 0,
        role: 'group',
        'aria-label': attrs.label,
        'data-test': attrs['data-test'],
        onpointerdown: (event: PointerEvent & { currentTarget: Element }) => {
          if (event.pointerType === 'mouse' && event.button !== 0) {
            return
          }
          event.currentTarget.setPointerCapture?.(event.pointerId)
          this.#drag = {
            x: event.clientX,
            y: event.clientY,
            edit: attrs.edit,
            scale: this.#scale(attrs),
            atX: event.clientX,
            atY: event.clientY,
          }
        },
        onpointermove: (event: PointerEvent) => {
          const drag = this.#drag
          if (drag) {
            drag.atX = event.clientX
            drag.atY = event.clientY
            attrs.onedit(
              this.#moved(
                attrs,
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
          this.#zoom(attrs, attrs.edit.zoom - event.deltaY * 0.002)
        },
        onkeydown: (event: KeyboardEvent) => this.#onkey(attrs, event),
      },
      m('canvas.image-cutter-canvas', {
        'aria-hidden': 'true',
        oncreate: ({ dom }: m.VnodeDOM) => {
          if (dom instanceof HTMLCanvasElement) {
            this.#canvas = dom
          }
        },
      }),
      m('div', {
        class: attrs.frameClass,
        'aria-hidden': 'true',
        style: {
          left: `${frame.x}px`,
          top: `${frame.y}px`,
          width: `${frame.width}px`,
          height: `${frame.height}px`,
        },
      }),
    )
  }
}

export type ImageZoomSliderAttrs = {
  /** none: nothing to zoom yet, the slider waits */
  source?: PictureSource
  edit: PictureEdit
  onedit: (edit: PictureEdit) => void
  label: string
  class: string
  'data-test'?: string
}

/**
 * How large the picture stands under its frame. Below "fills the frame" the ground shows, where
 * the frame allows it; taken hold of far from there, the slider catches at it on the way back.
 */
export class ImageZoomSlider implements m.ClassComponent<ImageZoomSliderAttrs> {
  #cameFromOutside = false

  view({
    attrs: { source, edit, onedit, label, class: className, ...rest },
  }: m.Vnode<ImageZoomSliderAttrs>) {
    const zoomMin = source ? chatImageZoomMin(source.width, source.height, edit) : 1
    const steps = framedSliderOfZoom(edit.zoom, zoomMin)
    const tookHold = () => {
      this.#cameFromOutside = Math.abs(steps) > CHAT_IMAGE_CATCH_STEPS
    }
    // a label around both: the word names the slider
    return m(
      'label',
      { class: className },
      m('span', label),
      m('input', {
        type: 'range',
        ...framedSliderRange(zoomMin),
        step: 1,
        value: steps,
        disabled: !source,
        'data-test': rest['data-test'],
        onpointerdown: tookHold,
        onkeydown: tookHold,
        oninput: (event: Event & { currentTarget: HTMLInputElement }) => {
          const asked = Number(event.currentTarget.value)
          const at = Number.isFinite(asked) ? asked : 0
          if (Math.abs(at) > CHAT_IMAGE_CATCH_STEPS) {
            this.#cameFromOutside = true
          }
          if (source) {
            onedit(
              zoomed(
                source,
                edit,
                zoomOfFramedSlider(caughtFramedSliderSteps(at, this.#cameFromOutside), zoomMin),
              ),
            )
          }
        },
      }),
    )
  }
}
