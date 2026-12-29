// AI-GENERATED — not an architecture reference
import { useMutation } from '@vue/apollo-composable'
import { BButton, BCol, BForm, BFormTextarea, BRow, type ButtonVariant } from 'bootstrap-vue-next'
import { CONTRIBUTION_MESSAGE_MAX_CHARS } from 'shared/browser'
import { computed, defineComponent, type PropType, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageAttachments } from '@/components/Chat/MessageAttachments'
import type { ContributionMessage } from '@/components/ContributionMessages/ContributionMessagesListItem'
import { rememberChatImage } from '@/composables/useChatImages'
import { useAppToast } from '@/composables/useToast'
import { createContributionMessage } from '@/graphql/mutations.js'
import { type ChosenPicture, pictureFailure, pictureInput } from '@/utils/messagePicture'

/** What sends a message of another thread than a contribution's, with its picture. */
export type SendMessage = (
  message: string,
  picture: ChosenPicture | null,
) => Promise<ContributionMessage>

/**
 * The reply field under a thread: a contribution's, or -- with `send` -- another one's (a support
 * request). `send` hands the words and the picture on and answers the message the thread shows;
 * what it throws is shown as it is. `maxLength` stops the field where the server stops: without
 * one where a contribution's does.
 */
export const ContributionMessagesFormular = defineComponent({
  name: 'ContributionMessagesFormular',
  props: {
    contributionId: { type: Number, required: true },
    send: {
      type: Function as PropType<SendMessage>,
      default: undefined,
    },
    maxLength: { type: Number, default: CONTRIBUTION_MESSAGE_MAX_CHARS },
  },
  emits: ['add-contribution-message'],
  setup(props, { emit, expose }) {
    const { t } = useI18n()
    const { toastSuccess, toastError } = useAppToast()

    const { mutate: createContributionMessageMutation } = useMutation(createContributionMessage)

    const formText = ref('')
    const picture = shallowRef<ChosenPicture | null>(null)
    const attachments = ref<{ clear: () => void } | null>(null)
    // a picture is being opened: a message sent now would go without it
    const opening = ref(false)

    const isSubmitting = ref(false)

    const disabled = computed(
      () => (formText.value === '' && !picture.value) || isSubmitting.value || opening.value,
    )

    const sendToContribution: SendMessage = async (message, chosen) => {
      const image = await pictureInput(chosen)
      const answer = await createContributionMessageMutation({
        contributionId: props.contributionId,
        message,
        image,
      })
      const sent = answer?.data.createContributionMessage
      if (image) {
        rememberChatImage(sent.image.imageUuid, image.data)
      }
      return sent
    }

    const onSubmit = async (event: Event) => {
      event.preventDefault()
      isSubmitting.value = true
      try {
        const message = await (props.send ?? sendToContribution)(formText.value, picture.value)

        formText.value = ''
        attachments.value?.clear()
        emit('add-contribution-message', message)
        toastSuccess(t('message.reply'))
      } catch (error) {
        toastError(pictureFailure(t, error) ?? (error as Error).message)
      } finally {
        isSubmitting.value = false
      }
    }

    const onReset = () => {
      formText.value = ''
      attachments.value?.clear()
    }

    expose({ formText })

    return () => (
      <div class='contribution-messages-formular'>
        <small class='ps-2 pt-3'>{t('form.reply')}</small>
        <div>
          <BForm onSubmit={onSubmit} onReset={onReset}>
            {/* The template's `.form-control { height: 50px }` overrides `rows` on a
                textarea. Releasing the height lets `rows` size the field again, so the
                reply box invites more than the two lines that 50px allowed. */}
            <BFormTextarea
              id='textarea'
              modelValue={formText.value}
              placeholder={t('form.memo')}
              maxlength={props.maxLength}
              rows={8}
              style={{ height: 'auto' }}
              onUpdate:modelValue={(value) => {
                formText.value = String(value)
              }}
            />
            <MessageAttachments
              ref={attachments}
              class='mt-2'
              v-model:picture={picture.value}
              held={isSubmitting.value}
              onUpdate:opening={(value: boolean) => {
                opening.value = value
              }}
            />
            <BRow class='mt-4 mb-4'>
              <BCol>
                <BButton type='reset' variant='secondary'>
                  {t('form.cancel')}
                </BButton>
              </BCol>
              <BCol class='text-end'>
                <BButton
                  type='submit'
                  variant={'gradido' as ButtonVariant}
                  disabled={disabled.value}
                >
                  {t('form.reply')}
                </BButton>
              </BCol>
            </BRow>
          </BForm>
        </div>
      </div>
    )
  },
})
