// AI-GENERATED — not an architecture reference
import { chatImageCut, drawChatImageCut } from '@frontend/utils/chatImageEdit'
import { isComputer } from '@frontend/utils/isComputer'
import type { ChosenPicture } from '@frontend/utils/messagePicture'
import m from 'mithril'
import { Field } from '@/components/ui/form/Field'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import { fileLinkSchema } from '@/schema'
import camera from '~icons/mdi/camera'
import close from '~icons/mdi/close'
import image from '~icons/mdi/image'
import { AttachFile } from './AttachFile'
import classes from './Attachments.module.css'
import type { AttachmentsDraft } from './AttachmentsDraft'

// the preview's side in CSS pixels, as in the stylesheet
const SIDE = 56

// several of a list's threads may stand on a page, each with its field for the link
let lastLinkFieldId = 0

export type AttachmentsAttrs = { class?: string; draft: AttachmentsDraft }

/** The picture, filling the square from its middle. */
function draw(canvas: HTMLCanvasElement, { source, edit }: ChosenPicture) {
  const context = canvas.getContext('2d')
  if (!context) {
    return
  }
  const side = Math.round(SIDE * Math.min(2, window.devicePixelRatio || 1))
  canvas.width = side
  canvas.height = side
  const cut = chatImageCut(source.width, source.height, edit)
  const scale = Math.max(side / cut.width, side / cut.height)
  const width = cut.width * scale
  const height = cut.height * scale
  drawChatImageCut(context, source.image, source.width, source.height, edit, {
    x: (side - width) / 2,
    y: (side - height) / 2,
    width,
    height,
  })
}

/**
 * What a form takes beside its words, under their field: a picture -- chosen, taken with a phone's
 * camera, or pasted where the caller hands the paste to the draft -- and the way of a file, through
 * SwissTransfer, with the field for its link.
 */
export class Attachments implements m.ClassComponent<AttachmentsAttrs> {
  #drawn?: ChosenPicture
  readonly #linkFieldId = `file-link-${++lastLinkFieldId}`

  #preview(draft: AttachmentsDraft) {
    const chosen = draft.chosen
    const show = ({ dom }: m.VnodeDOM) => {
      if (chosen && chosen !== this.#drawn) {
        this.#drawn = chosen
        draw(dom as HTMLCanvasElement, chosen)
      }
    }
    return m(
      'div',
      { class: classes.attached, 'data-test': 'chat-compose-attached' },
      draft.opening
        ? m('span', { class: classes.waiting, 'aria-hidden': 'true' })
        : m('canvas', {
            class: classes.picture,
            'aria-hidden': 'true',
            // a new square has nothing drawn on it yet
            oncreate: (vnode) => {
              this.#drawn = undefined
              show(vnode)
            },
            onupdate: show,
          }),
      m(
        'div',
        { class: classes.words },
        draft.opening
          ? t('chatThread.imagePreparing')
          : [t('chatThread.imageReady'), ' ', m('small', t('chatThread.imageReadyHint'))],
      ),
      !draft.opening &&
        !draft.held &&
        m(
          'button',
          {
            type: 'button',
            class: classes.remove,
            'aria-label': t('chatThread.imageRemove'),
            title: t('chatThread.imageRemove'),
            'data-test': 'chat-compose-attached-remove',
            onclick: () => draft.removePicture(),
          },
          icon(close),
        ),
    )
  }

  // a file field inside its label: the label opens it, the keyboard reaches it
  #pick(draft: AttachmentsDraft, test: string, svg: string, words: string, capture?: string) {
    return m(
      'label.btn.btn-sm.btn-outline-secondary.mb-0',
      { class: `${classes.pick} ${draft.held ? 'disabled' : ''}` },
      m('input.visually-hidden', {
        type: 'file',
        accept: 'image/*',
        disabled: draft.held,
        capture,
        'data-test': test,
        onchange: (event: Event & { target: HTMLInputElement }) => {
          const file = event.target.files?.[0]
          // the same file chosen again is a change again
          event.target.value = ''
          if (file) {
            draft.open(file)
          }
        },
      }),
      icon(svg),
      ` ${words}`,
    )
  }

  view({ attrs: { draft, class: more } }: m.Vnode<AttachmentsAttrs>) {
    return m(
      'div',
      { class: more },
      (draft.chosen || draft.opening) && this.#preview(draft),
      draft.problem &&
        m(
          'p.small.text-danger.mb-2',
          { role: 'alert', 'data-test': 'attach-picture-problem' },
          draft.problem,
        ),
      m(
        '.d-flex.flex-wrap.gap-2',
        this.#pick(draft, 'attach-picture', image, t('fileTransfer.attachPicture')),
        // on a computer it would be a second "Bild anhängen"
        !isComputer() &&
          this.#pick(draft, 'attach-camera', camera, t('chatThread.attachCamera'), 'environment'),
        m(AttachFile, { draft }),
      ),
      draft.linkShown &&
        m(
          '.mt-3',
          m(Field, {
            id: this.#linkFieldId,
            label: t('fileTransfer.field'),
            name: 'fileLink',
            placeholder: 'https://',
            disabled: draft.held,
            schema: fileLinkSchema(),
            defaultValue: draft.fileLink,
            // Enter after the link sends nothing: the button of the form does
            onkeydown: (event: KeyboardEvent) => {
              if (event.key === 'Enter') {
                event.preventDefault()
              }
            },
            oninput: (_link, typed) => {
              draft.fileLink = typed
            },
          }),
        ),
    )
  }
}
