// AI-GENERATED — not an architecture reference
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatFileHint } from '@/components/Chat/ChatFileHint'
import IMdiPaperclip from '~icons/mdi/paperclip'

/**
 * "Datei anhängen" under the words of a contribution, a support request or a message in their
 * threads: the chat's paperclip with its word, and behind it the chat's hint to SwissTransfer, whose
 * last step names the field for the link. `hint`: it was opened.
 */
export const AttachFile = defineComponent({
  name: 'AttachFile',
  emits: ['hint'],
  setup(_, { emit }) {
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
        <ChatFileHint v-model={open.value} lastStep={t('fileTransfer.stepField')} />
      </div>
    )
  },
})
