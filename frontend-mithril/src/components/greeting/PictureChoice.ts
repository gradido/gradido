// AI-GENERATED — not an architecture reference
import './PictureChoice.css'
import { chatImageProblemWords, openChatImage } from '@frontend/utils/chatImage'
import { isComputer } from '@frontend/utils/isComputer'
import { pastedImage, pasteIsFor } from '@frontend/utils/pastedImage'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotifs,
} from '@frontend/utils/thankYouMotifs'
import {
  type openThankYouRenditions,
  thankYouPictureEdit,
  thankYouPicturePreview,
} from '@frontend/utils/thankYouPicture'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { chatImageProblem } from '@/browser/chatImage'
import type { PictureEdit, PictureSource } from '@/components/ui/ImageCutter'
import { t } from '@/i18n'
import { ImageEditor } from './ImageEditor'

/** The member's own photo: as chosen, how it is cut, and the cut as an address to show. */
export type GreetingPhoto = {
  source: PictureSource
  edit: PictureEdit
  preview: string
  /** the JPEGs of a greeting made before, as they came: they go out again as long as it is not cut anew */
  renditions?: NonNullable<Awaited<ReturnType<typeof openThankYouRenditions>>>['renditions']
}

export type PictureChoiceAttrs = {
  /** the motif chosen; null where the photo is */
  motif: string | null
  photo: GreetingPhoto | null
  /** a photo is still coming from elsewhere: nothing can be chosen meanwhile */
  busy?: boolean
  onmotif: (motif: string | null) => void
  onphoto: (photo: GreetingPhoto) => void
}

function check() {
  return m(
    'span.tyg-motif-check',
    { 'aria-hidden': 'true' },
    m(
      'svg',
      {
        viewBox: '0 0 20 20',
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 2.2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      m('path', { d: 'M5 10.5l3.5 3.5L15 7' }),
    ),
  )
}

// `#icon()` of send/SendPicture.ts draws it smaller: a third one makes one function of them,
// with the size
function room() {
  return m(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: 30,
      height: 30,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.6,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    m('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 2.5 }),
    m('circle', { cx: 8.5, cy: 10, r: 1.6 }),
    m('path', { d: 'M4 17l5-4.5 3.5 3 3-2.5 4.5 4' }),
  )
}

function camera() {
  return m(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: 20,
      height: 20,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    m('path', {
      d: 'M4 8.5h3l1.5-2.5h7L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5z',
    }),
    m('circle', { cx: 12, cy: 13.5, r: 3.5 }),
  )
}

/**
 * The picture a greeting carries: one of the motifs, or a photo of the member's own -- chosen,
 * taken with the camera (not on a computer) or pasted, then cut to the card in the editor. A tap
 * on the chosen photo opens the editor again.
 */
export class PictureChoice implements m.ClassComponent<PictureChoiceAttrs> {
  #root?: Element
  #preparing = false
  #problem: string | null = null
  #inEditor?: { source: PictureSource; edit: PictureEdit }
  // a large photo read late does not replace one chosen after it
  #round = 0
  #attrs!: PictureChoiceAttrs

  readonly #onpaste = (event: ClipboardEvent) => {
    if (event.defaultPrevented || this.#attrs.busy || this.#inEditor) {
      return
    }
    const file = pasteIsFor(event, this.#root) ? pastedImage(event) : null
    if (file) {
      event.preventDefault()
      this.#open(file)
      m.redraw()
    }
  }

  oncreate({ dom }: m.VnodeDOM<PictureChoiceAttrs>) {
    this.#root = dom
    document.addEventListener('paste', this.#onpaste)
  }

  onremove() {
    document.removeEventListener('paste', this.#onpaste)
  }

  async #open(file: File) {
    const round = ++this.#round
    this.#problem = null
    this.#preparing = true
    try {
      const source = await openChatImage(file)
      if (round === this.#round) {
        this.#inEditor = { source, edit: thankYouPictureEdit() }
      }
    } catch (error) {
      if (round === this.#round) {
        this.#problem = chatImageProblem(error)
      }
    } finally {
      if (round === this.#round) {
        this.#preparing = false
      }
      m.redraw()
    }
  }

  #take(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0]
    // the same file chosen again is a choice again
    event.currentTarget.value = ''
    if (file) {
      this.#open(file)
    }
  }

  #applyEdit(edit: PictureEdit) {
    const edited = this.#inEditor
    if (!edited) {
      return
    }
    try {
      const preview = thankYouPicturePreview(edited.source, edit)
      this.#problem = null
      this.#attrs.onphoto({ source: edited.source, edit, preview })
    } catch {
      this.#problem = 'FORMAT'
    }
  }

  view({ attrs }: m.Vnode<PictureChoiceAttrs>) {
    this.#attrs = attrs
    const { motif, photo, busy, onmotif } = attrs
    const photoChosen = motif === null && photo !== null
    const waiting = this.#preparing || busy
    return m(
      '.thank-you-picture-choice',
      { 'data-test': 'thank-you-greeting-picture-choice' },
      m(
        '.tyg-motifs',
        thankYouMotifs(t)
          .filter((tile) => tile !== null)
          .map((tile) =>
            m(
              'button.tyg-motif',
              {
                key: tile.key,
                type: 'button',
                class: tile.key === motif ? 'is-chosen' : undefined,
                'aria-pressed': String(tile.key === motif),
                'data-test': `thank-you-greeting-motif-${tile.key}`,
                onclick: () => {
                  this.#problem = null
                  onmotif(tile.key)
                },
              },
              m('img', {
                src: `${BASE_PATH}${tile.src}`,
                alt: '',
                width: THANK_YOU_MOTIF_WIDTH,
                height: THANK_YOU_MOTIF_HEIGHT,
              }),
              m('span.tyg-motif-name', tile.name),
              tile.key === motif ? check() : undefined,
            ),
          ),
        m(
          '.tyg-motif.tyg-own',
          {
            class: [photoChosen && 'is-chosen', !photo && 'is-empty', waiting && 'is-busy']
              .filter(Boolean)
              .join(' '),
            'aria-busy': waiting ? 'true' : undefined,
            'data-test': 'thank-you-greeting-own',
          },
          photo
            ? m(
                'button.tyg-own-face',
                {
                  type: 'button',
                  'aria-pressed': String(photoChosen),
                  'data-test': 'thank-you-greeting-photo',
                  onclick: () => {
                    if (photoChosen) {
                      this.#inEditor = { source: photo.source, edit: photo.edit }
                    } else {
                      onmotif(null)
                    }
                  },
                },
                m('img', {
                  src: photo.preview,
                  alt: '',
                  width: THANK_YOU_MOTIF_WIDTH,
                  height: THANK_YOU_MOTIF_HEIGHT,
                  'data-test': 'thank-you-greeting-photo-picture',
                }),
                m('span.tyg-motif-name', t('thank-you-greeting.picture.own')),
                photoChosen ? m('span.visually-hidden', t('chatThread.imageEdit')) : undefined,
                photoChosen ? check() : undefined,
              )
            : m(
                'label.tyg-own-face',
                {
                  for: 'thank-you-greeting-picker',
                  'data-test': 'thank-you-greeting-photo-choose',
                },
                m('span.tyg-own-room', { 'aria-hidden': 'true' }, room()),
                m('span.tyg-motif-name', t('thank-you-greeting.picture.own')),
              ),
          m('input#thank-you-greeting-picker.visually-hidden.tyg-own-field', {
            type: 'file',
            accept: 'image/*',
            disabled: busy,
            'data-test': 'thank-you-greeting-photo-picker',
            onchange: (event: Event & { currentTarget: HTMLInputElement }) => this.#take(event),
          }),
          photo
            ? m(
                'label.tyg-own-other',
                { for: 'thank-you-greeting-picker', 'data-test': 'thank-you-greeting-photo-other' },
                t('thank-you-greeting.picture.other'),
              )
            : undefined,
        ),
        // a computer's browser takes no notice of `capture`: there it would be a second picker
        isComputer()
          ? undefined
          : [
              m('input#thank-you-greeting-camera.visually-hidden.tyg-camera-field', {
                type: 'file',
                accept: 'image/*',
                capture: 'environment',
                disabled: busy,
                'data-test': 'thank-you-greeting-camera-field',
                onchange: (event: Event & { currentTarget: HTMLInputElement }) => this.#take(event),
              }),
              m(
                'label.tyg-camera',
                {
                  for: 'thank-you-greeting-camera',
                  class: waiting ? 'is-busy' : undefined,
                  'data-test': 'thank-you-greeting-camera',
                },
                camera(),
                m('span', t('chatThread.attachCamera')),
              ),
            ],
      ),
      this.#problem
        ? m(
            'p.tyg-picture-problem',
            { role: 'alert', 'data-test': 'thank-you-greeting-picture-problem' },
            chatImageProblemWords(this.#problem, t),
          )
        : undefined,
      m(
        'p.visually-hidden',
        { role: 'status', 'data-test': 'thank-you-greeting-picture-status' },
        waiting ? t('chatThread.imagePreparing') : '',
      ),
      this.#inEditor
        ? m(ImageEditor, {
            source: this.#inEditor.source,
            edit: this.#inEditor.edit,
            ondone: (edit) => this.#applyEdit(edit),
            onclose: () => {
              this.#inEditor = undefined
            },
          })
        : undefined,
    )
  }
}
