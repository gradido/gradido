// AI-GENERATED — not an architecture reference
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatFileHint } from '@/components/Chat/ChatFileHint'
import IMdiPaperclip from '~icons/mdi/paperclip'

/**
 * "Datei anhängen" under the field of a contribution's or a support request's message: the chat's
 * paperclip with its word, and behind it the chat's hint to SwissTransfer. `hint`: it was opened.
 */
export const AttachFile = defineComponent({
  name: 'AttachFile',
  props: {
    /** The last step of the hint: into the words of the field, where nothing else is said. */
    lastStep: { type: String, default: undefined },
  },
  emits: ['hint'],
  setup(props, { emit }) {
    const { t } = useI18n()
    const open = ref(false)

    return () => (
      <div>
        <button
          type='button'
          class='btn btn-sm btn-outline-secondary'
          data-test='attach-file'
          onClick={() => {
            open.value = true
            emit('hint')
          }}
        >
          <IMdiPaperclip aria-hidden='true' /> {t('fileTransfer.attach')}
        </button>
        <ChatFileHint
          v-model={open.value}
          lastStep={props.lastStep ?? t('fileTransfer.stepText')}
        />
      </div>
    )
  },
})
