// AI-GENERATED — not an architecture reference
import { computed, defineComponent, type PropType, ref, useId, type VNode, withKeys } from 'vue'
import { useI18n } from 'vue-i18n'
import { AttachFile } from '@/components/Chat/AttachFile'
import { ChatImageEditor } from '@/components/Chat/ChatImageEditor'
import { ChosenPicturePreview } from '@/components/Chat/ChosenPicturePreview'
import { ValidatedInput } from '@/components/Inputs/ValidatedInput'
import type { Attachments } from '@/composables/useAttachments'
import { usePastedImage } from '@/composables/usePastedImage'
import { chatImageProblemWords } from '@/utils/chatImage'
import { isComputer } from '@/utils/isComputer'
import type { ChosenPicture } from '@/utils/messagePicture'
import { pasteIsFor } from '@/utils/pastedImage'
import { fileLinkRules } from '@/validationSchemas'
import IMdiCamera from '~icons/mdi/camera'
import IMdiImage from '~icons/mdi/image'
import classes from './MessageAttachments.module.scss'

/**
 * Under the words of a contribution, of a support request or of a message in their threads: what
 * goes with them (useAttachments, which the form holds), with the chat's means. A picture --
 * chosen, taken with a phone's camera or pasted, turned and cut in the chat's editor, one a message
 * -- and the way of a file, through SwissTransfer, with the field for its link.
 *
 * `held`: the words are on their way, nothing changes until they are there.
 */
export const MessageAttachments = defineComponent({
  name: 'MessageAttachments',
  props: {
    attachments: { type: Object as PropType<Attachments>, required: true },
    held: { type: Boolean, default: false },
  },
  setup(props) {
    const { t } = useI18n()
    const id = useId()
    const root = ref<HTMLElement | null>(null)
    const picker = ref<HTMLInputElement | null>(null)
    const editing = ref(false)
    const { picture, opening, problem, open, choose, removePicture, fileLink, fileLinkShown } =
      props.attachments
    const problemWords = computed(() => chatImageProblemWords(problem.value, t))
    // on a computer `capture` does nothing, and the button would be a second "Bild anhängen"
    const offersCamera = !isComputer()

    // In the form the keyboard stands in: a page can show several.
    usePastedImage(open, (event: ClipboardEvent) => {
      const form = root.value?.closest('form')
      return (
        !props.held &&
        pasteIsFor(event, root.value) &&
        !!form?.contains(event.target as Node | null)
      )
    })

    const remove = () => {
      removePicture()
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
          onChange={choose}
          {...more}
        />
        <label for={`${id}-${name}`} class='btn btn-sm btn-outline-secondary mb-0'>
          {icon} {words}
        </label>
      </span>
    )

    return () => (
      <div ref={root}>
        {opening.value || picture.value ? (
          <ChosenPicturePreview
            picture={picture.value}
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
          <AttachFile
            onHint={() => {
              fileLinkShown.value = true
            }}
          />
        </div>
        {fileLinkShown.value ? (
          <div class='mt-3'>
            <ValidatedInput
              modelValue={fileLink.value}
              name='fileLink'
              // a list holds a form in each of its threads
              fieldId={`${id}-link`}
              label={t('fileTransfer.field')}
              placeholder='https://'
              type='text'
              rules={fileLinkRules}
              disabled={props.held}
              // Enter after the link sends nothing: the button of the form does
              onKeydown={withKeys((event) => event.preventDefault(), ['enter'])}
              onUpdate:modelValue={(value: string) => {
                fileLink.value = value
              }}
            />
          </div>
        ) : null}
        {picture.value ? (
          <ChatImageEditor
            v-model={editing.value}
            source={picture.value.source}
            edit={picture.value.edit}
            onDone={(edit: ChosenPicture['edit']) => {
              if (picture.value) {
                picture.value = { ...picture.value, edit }
              }
            }}
          />
        ) : null}
      </div>
    )
  },
})
