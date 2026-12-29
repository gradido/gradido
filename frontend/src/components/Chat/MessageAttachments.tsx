// AI-GENERATED — not an architecture reference
import {
  computed,
  defineComponent,
  onBeforeUnmount,
  type PropType,
  ref,
  useId,
  type VNode,
} from 'vue'
import { useI18n } from 'vue-i18n'
import { AttachFile } from '@/components/Chat/AttachFile'
import { ChatImageEditor } from '@/components/Chat/ChatImageEditor'
import { ChosenPicturePreview } from '@/components/Chat/ChosenPicturePreview'
import { usePastedImage } from '@/composables/usePastedImage'
import { chatImageProblemWords, openChatImage } from '@/utils/chatImage'
import { CHAT_IMAGE_UNEDITED } from '@/utils/chatImageEdit'
import { isComputer } from '@/utils/isComputer'
import type { ChosenPicture } from '@/utils/messagePicture'
import { pasteIsFor } from '@/utils/pastedImage'
import IMdiCamera from '~icons/mdi/camera'
import IMdiImage from '~icons/mdi/image'
import classes from './MessageAttachments.module.scss'

/**
 * What a message to the moderation or the support can carry beside its words, under their field,
 * with the chat's means: a picture (v-model:picture) -- chosen, taken with a phone's camera or pasted, turned and
 * cut in the chat's editor, one a message -- and the way of a file, through SwissTransfer.
 *
 * `held`: the message is on its way, nothing changes until it is there. `update:opening`: a
 * picture is being opened -- a message sent now would go without it.
 */
export const MessageAttachments = defineComponent({
  name: 'MessageAttachments',
  props: {
    picture: { type: Object as PropType<ChosenPicture | null>, default: null },
    held: { type: Boolean, default: false },
    /** The last step of the hint to SwissTransfer, where the link has a field of its own. */
    lastStep: { type: String, default: undefined },
  },
  /** `hint`: the hint to SwissTransfer was opened */
  emits: ['update:picture', 'update:opening', 'hint'],
  setup(props, { emit, expose }) {
    const { t } = useI18n()
    const id = useId()
    const root = ref<HTMLElement | null>(null)
    const picker = ref<HTMLInputElement | null>(null)
    const opening = ref(false)
    const editing = ref(false)
    const problem = ref<string | null>(null)
    const problemWords = computed(() => chatImageProblemWords(problem.value, t))
    // on a computer `capture` does nothing, and the button would be a second "Bild anhängen"
    const offersCamera = !isComputer()

    const setOpening = (value: boolean) => {
      opening.value = value
      emit('update:opening', value)
    }

    // Only the newest one counts: a large photo still being opened must not take the place of the
    // one chosen after it.
    let chosen = 0
    const open = async (file: File) => {
      const round = ++chosen
      problem.value = null
      setOpening(true)
      try {
        const source = await openChatImage(file)
        if (round === chosen) {
          emit('update:picture', { source, edit: CHAT_IMAGE_UNEDITED })
        }
      } catch (error) {
        if (round === chosen) {
          problem.value = (error as { problem?: string }).problem ?? 'FORMAT'
        }
      } finally {
        if (round === chosen) {
          setOpening(false)
        }
      }
    }

    const take = (event: Event) => {
      const input = event.target as HTMLInputElement
      const [file] = Array.from(input.files ?? [])
      // the same file chosen again is a change again
      input.value = ''
      if (file) {
        open(file)
      }
    }

    // Taken off the page with a picture still opening, it opens none any more: a form that waits
    // for it would wait for good.
    onBeforeUnmount(() => {
      chosen += 1
      if (opening.value) {
        setOpening(false)
      }
    })

    // In the form the keyboard stands in: a page can show several.
    usePastedImage(open, (event: ClipboardEvent) => {
      const form = root.value?.closest('form')
      return (
        !props.held &&
        pasteIsFor(event, root.value) &&
        !!form?.contains(event.target as Node | null)
      )
    })

    /** No picture, none on its way, nothing said of the last one: the form begins anew. */
    const clear = () => {
      chosen += 1
      problem.value = null
      setOpening(false)
      emit('update:picture', null)
    }
    expose({ clear })

    const remove = () => {
      clear()
      picker.value?.focus({ preventScroll: true })
    }

    /** A label for a field hidden from the eye only: the keyboard and an embedded frame reach it. */
    const pickButton = (
      name: 'picture' | 'camera',
      words: string,
      icon: VNode,
      more: object = {},
    ) => (
      <span>
        <input
          id={`${id}-${name}`}
          type='file'
          accept='image/*'
          disabled={props.held}
          class={['visually-hidden', classes.field]}
          data-test={`attach-${name}`}
          onChange={take}
          {...more}
        />
        <label for={`${id}-${name}`} class='btn btn-sm btn-outline-secondary mb-0'>
          {icon} {words}
        </label>
      </span>
    )

    return () => (
      <div ref={root}>
        {opening.value || props.picture ? (
          <ChosenPicturePreview
            picture={props.picture}
            preparing={opening.value || props.held}
            onEdit={() => {
              editing.value = true
            }}
            onRemove={remove}
          />
        ) : null}
        {problem.value ? (
          <p class='small text-danger mb-2' role='alert' data-test='attach-picture-problem'>
            {problemWords.value}
          </p>
        ) : null}
        <div class='d-flex flex-wrap gap-2'>
          {pickButton(
            'picture',
            t('fileTransfer.attachPicture'),
            <IMdiImage aria-hidden='true' />,
            { ref: picker },
          )}
          {offersCamera
            ? pickButton(
                'camera',
                t('chatThread.attachCamera'),
                <IMdiCamera aria-hidden='true' />,
                {
                  capture: 'environment',
                },
              )
            : null}
          <AttachFile lastStep={props.lastStep} onHint={() => emit('hint')} />
        </div>
        {props.picture ? (
          <ChatImageEditor
            v-model={editing.value}
            source={props.picture.source}
            edit={props.picture.edit}
            onDone={(edit: ChosenPicture['edit']) =>
              emit('update:picture', { ...props.picture, edit })
            }
          />
        ) : null}
      </div>
    )
  },
})
