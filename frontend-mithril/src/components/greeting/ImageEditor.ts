// AI-GENERATED — not an architecture reference
import './ImageEditor.css'
import { mirrorChatImage, turnChatImage } from '@frontend/utils/chatImageEdit'
import m from 'mithril'
import {
  ImageCutter,
  ImageZoomSlider,
  type PictureEdit,
  type PictureSource,
} from '@/components/ui/ImageCutter'
import { icon } from '@/components/ui/icon'
import { Modal } from '@/components/ui/Modal'
import { t } from '@/i18n'
import turnIcon from '~icons/bi/arrow-clockwise'
import mirrorIcon from '~icons/bi/symmetry-vertical'

export type ImageEditorAttrs = {
  source: PictureSource
  edit: PictureEdit
  ondone: (edit: PictureEdit) => void
  onclose: () => void
}

/**
 * The window a photo is cut to a frame in, dark as a photo is looked at: moved, zoomed, turned
 * and mirrored. The frame is always filled: where the photo does not reach, the ground shows.
 * Nothing is sent from here; `ondone` hands the cut.
 */
export class ImageEditor implements m.ClassComponent<ImageEditorAttrs> {
  #draft!: PictureEdit

  oninit({ attrs: { edit } }: m.Vnode<ImageEditorAttrs>) {
    this.#draft = edit
  }

  view({ attrs: { source, ondone, onclose } }: m.Vnode<ImageEditorAttrs>) {
    const onedit = (edit: PictureEdit) => {
      this.#draft = edit
    }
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
        m(ImageCutter, {
          source,
          edit: this.#draft,
          onedit,
          margin: 18,
          class: 'chat-image-editor-stage',
          frameClass: 'chat-image-editor-frame',
          label: t('chatThread.imageStage'),
          'data-test': 'chat-image-editor-stage',
        }),
        m(
          '.chat-image-editor-controls',
          m(ImageZoomSlider, {
            source,
            edit: this.#draft,
            onedit,
            label: t('chatThread.imageZoom'),
            class: 'chat-image-editor-size',
            'data-test': 'chat-image-editor-zoom',
          }),
          m(
            '.chat-image-editor-tools',
            m(
              'button.chat-image-editor-tool',
              {
                type: 'button',
                'data-test': 'chat-image-editor-turn',
                onclick: () => onedit(turnChatImage(this.#draft)),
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
                onclick: () => onedit(mirrorChatImage(this.#draft)),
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
