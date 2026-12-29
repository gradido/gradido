// AI-GENERATED — not an architecture reference
import { defineComponent, nextTick, onMounted, type PropType, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { chatImageCut, drawChatImageCut } from '@/utils/chatImageEdit'
import type { ChosenPicture } from '@/utils/messagePicture'
import IMdiClose from '~icons/mdi/close'
import IMdiPencil from '~icons/mdi/pencil'
import classes from './ChatComposeBar.module.scss'

/** A class by its name and in the module's spelling: the stylesheet's rules hang on the latter. */
const cls = (...names: string[]) => names.flatMap((name) => [name, classes[name]])

/** The preview's side in CSS pixels (3.5rem, the stylesheet's square). */
const THUMB = 56

/**
 * The picture that goes with the next message (the mockup, "Bild gewählt, vor dem Senden"): while
 * it is opened or made small for sending, a quiet square and "Bild wird vorbereitet …"; otherwise
 * the picture as it will go -- drawn from the picture as chosen, cut as the member cut it (E-047)
 * --, a pencil for the editor and a round button to take it off.
 */
export const ChosenPicturePreview = defineComponent({
  name: 'ChosenPicturePreview',
  props: {
    picture: { type: Object as PropType<ChosenPicture | null>, default: null },
    preparing: { type: Boolean, default: false },
  },
  emits: ['edit', 'remove'],
  setup(props, { emit }) {
    const { t } = useI18n()
    const thumb = ref<HTMLCanvasElement | null>(null)

    /**
     * The cutout, filling the square from its middle, at the screen's own resolution (at most
     * twice, as the avatar's preview). The same drawing as the editor's and the picture that is
     * sent (drawChatImageCut), so the three show the same part.
     */
    const drawThumb = () => {
      const canvas = thumb.value
      const context = canvas?.getContext('2d')
      if (!canvas || !context || !props.picture) {
        return
      }
      const size = Math.round(THUMB * Math.min(2, window.devicePixelRatio || 1))
      canvas.width = size
      canvas.height = size
      const { source, edit } = props.picture
      const cut = chatImageCut(source.width, source.height, edit)
      const scale = Math.max(size / cut.width, size / cut.height)
      const width = cut.width * scale
      const height = cut.height * scale
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      drawChatImageCut(context, source.image, source.width, source.height, edit, {
        x: (size - width) / 2,
        y: (size - height) / 2,
        width,
        height,
      })
    }
    watch([() => props.picture, () => props.preparing], async () => {
      await nextTick()
      drawThumb()
    })
    onMounted(drawThumb)

    return () => (
      <div class={cls('chat-compose-attached')} data-test='chat-compose-attached'>
        {props.preparing ? (
          <span class={cls('chat-compose-attached-wait')} aria-hidden='true' />
        ) : (
          // A press on the picture opens the editor as the pencil does; the pencil is the one the
          // keyboard and a screen reader reach, so the picture is not a second stop.
          <canvas
            ref={thumb}
            class={cls('chat-compose-attached-picture')}
            aria-hidden='true'
            data-test='chat-compose-attached-picture'
            onClick={() => emit('edit')}
          />
        )}
        <div class={cls('chat-compose-attached-words')} data-test='chat-compose-attached-words'>
          {props.preparing ? (
            t('chatThread.imagePreparing')
          ) : (
            <>
              {t('chatThread.imageReady')} <small>{t('chatThread.imageReadyHint')}</small>
            </>
          )}
        </div>
        {/* "Bild bearbeiten" (E-047): turn, mirror, cut -- a choice, never a step on the way. */}
        {!props.preparing ? (
          <button
            type='button'
            class={cls('chat-compose-attached-remove', 'chat-compose-attached-edit')}
            aria-label={t('chatThread.imageEdit')}
            title={t('chatThread.imageEdit')}
            data-test='chat-compose-attached-edit'
            onClick={() => emit('edit')}
          >
            <IMdiPencil class={cls('chat-compose-attached-remove-icon')} aria-hidden='true' />
          </button>
        ) : null}
        {!props.preparing ? (
          <button
            type='button'
            class={cls('chat-compose-attached-remove')}
            aria-label={t('chatThread.imageRemove')}
            title={t('chatThread.imageRemove')}
            data-test='chat-compose-attached-remove'
            onClick={() => emit('remove')}
          >
            <IMdiClose class={cls('chat-compose-attached-remove-icon')} aria-hidden='true' />
          </button>
        ) : null}
      </div>
    )
  },
})
