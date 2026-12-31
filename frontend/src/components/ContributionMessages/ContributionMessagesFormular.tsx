// AI-GENERATED — not an architecture reference
import { useMutation } from '@vue/apollo-composable'
import { BButton, BCol, BForm, BFormTextarea, BRow, type ButtonVariant } from 'bootstrap-vue-next'
import { CONTRIBUTION_MESSAGE_MAX_CHARS, withFileLink } from 'shared/browser'
import { computed, defineComponent, type PropType, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageAttachments, type WithClip } from '@/components/Chat/MessageAttachments'
import type { ContributionMessage } from '@/components/ContributionMessages/ContributionMessagesListItem'
import { useAttachments } from '@/composables/useAttachments'
import { rememberChatImage } from '@/composables/useChatImages'
import { useAppToast } from '@/composables/useToast'
import { createContributionMessage } from '@/graphql/mutations.js'
import { type PictureInput, pictureFailure } from '@/utils/messagePicture'

/** What sends a message of another thread than a contribution's, with its picture. */
export type SendMessage = (
  message: string,
  image: PictureInput | null,
) => Promise<ContributionMessage>

/**
 * The reply field under a thread: a contribution's, or -- with `send` -- another one's (a support
 * request). `send` hands the words, a link to files under them, and the picture on and answers the
 * message the thread shows; what it throws is shown as it is. `maxLength` stops the field where the
 * server stops: without one where a contribution's does.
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
    const attachments = useAttachments()
    const maxLength = computed(() => props.maxLength - attachments.linkLength.value)

    // the link came after the words, and left them less room
    const tooLong = computed(() => formText.value.length > maxLength.value)

    const isSubmitting = ref(false)

    const disabled = computed(
      () =>
        (formText.value === '' && attachments.isEmpty.value) ||
        tooLong.value ||
        isSubmitting.value ||
        !attachments.ready.value,
    )

    const sendToContribution: SendMessage = async (message, image) => {
      const answer = await createContributionMessageMutation({
        contributionId: props.contributionId,
        message,
        image,
      })
      return answer?.data.createContributionMessage
    }

    const onSubmit = async (event: Event) => {
      event.preventDefault()
      isSubmitting.value = true
      try {
        const { image, fileLink } = await attachments.input()
        const message = await (props.send ?? sendToContribution)(
          withFileLink(formText.value, fileLink),
          image ?? null,
        )
        if (image && message.image) {
          rememberChatImage(message.image.imageUuid, image.data)
        }

        formText.value = ''
        attachments.clear()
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
      attachments.clear()
    }

    expose({ formText })

    return () => (
      <div class='contribution-messages-formular'>
        <small class='ps-2 pt-3'>{t('form.reply')}</small>
        <div>
          <BForm onSubmit={onSubmit} onReset={onReset}>
            <MessageAttachments attachments={attachments} held={isSubmitting.value}>
              {{
                default: ({ withClip }: WithClip) => [
                  // The template's `.form-control { height: 50px }` overrides `rows` on a
                  // textarea. Releasing the height lets `rows` size the field again, so the
                  // reply box invites more than the two lines that 50px allowed.
                  withClip(
                    <BFormTextarea
                      id='textarea'
                      modelValue={formText.value}
                      placeholder={t('form.memo')}
                      maxlength={maxLength.value}
                      // what is typed while they are on their way would go with them, or be lost
                      disabled={isSubmitting.value}
                      rows={8}
                      style={{ height: 'auto' }}
                      onUpdate:modelValue={(value) => {
                        formText.value = String(value)
                      }}
                    />,
                  ),
                  tooLong.value ? (
                    <div class='small text-danger' role='alert'>
                      {t('form.validation.memo.max', { max: maxLength.value })}
                    </div>
                  ) : null,
                ],
              }}
            </MessageAttachments>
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
