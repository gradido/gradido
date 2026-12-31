// AI-GENERATED — not an architecture reference
import { useMutation } from '@vue/apollo-composable'
import {
  BButton,
  BCol,
  BForm,
  BFormGroup,
  BLink,
  BRow,
  type ButtonVariant,
} from 'bootstrap-vue-next'
import { withFileLink } from 'shared/browser'
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageAttachments, type WithClip } from '@/components/Chat/MessageAttachments'
import { I18nText } from '@/components/I18nText'
import { ValidatedInput } from '@/components/Inputs/ValidatedInput'
import { SupportMatchingTick } from '@/components/Support/SupportMatchingTick'
import { ThemedSelect } from '@/components/ThemedSelect'
import { useAttachments } from '@/composables/useAttachments'
import { rememberChatImage } from '@/composables/useChatImages'
import { pollChatNow } from '@/composables/useChatUpdates'
import { useCreationGroupChoice } from '@/composables/useCreationGroupChoice'
import { useAppToast } from '@/composables/useToast'
import CONFIG from '@/config'
import { createSupportTicket } from '@/graphql/supportTickets.graphql'
import { useWalletStore } from '@/store/useWalletStore'
import { supportTicketRefusal } from '@/utils/supportTicketRefusal'
import { MESSAGE_MAX_CHARS, memoTooLong, supportTicketText } from '@/validationSchemas'

/**
 * "Schreiben": a request to the support (SUA-005, SUA-011). The member's creation group is
 * pre-filled as on a contribution, and the sentence under it says who reads the request.
 *
 * While the community has new requests switched off (K5, SUA-024 1 b), a sentence with the
 * support's address stands in the form's place; a request the server refuses for the switch --
 * a form that was open before -- says the same, and the chat's beat is asked at once, which
 * brings the switch and puts the sentence there. Where the member had typed something when the
 * switch went off, the form stays under the sentence, without a way to send: the words stay in
 * reach, to copy them into a mail, until "Abbrechen" empties the field.
 */
export const SupportForm = defineComponent({
  name: 'SupportForm',
  emits: ['sent'],
  setup(_, { emit, expose }) {
    const { t } = useI18n()
    const { toastSuccess, toastError } = useAppToast()
    const store = useWalletStore()
    const { selected, options, selectedLabel, pending } = useCreationGroupChoice()
    const { mutate: createSupportTicketMutation } = useMutation(createSupportTicket)

    const text = ref('')
    const attachments = useAttachments()
    const maxLength = computed(() => MESSAGE_MAX_CHARS - attachments.linkLength.value)
    const textRules = computed(() => supportTicketText.max(maxLength.value, memoTooLong))
    const matchingVisible = ref(false)
    const sending = ref(false)
    // A new field after "Abbrechen": the field shows whether its words are valid only once the
    // member has typed in it.
    const field = ref(0)

    // new requests switched off (K5): the server would refuse a request, so nothing is sent
    const off = computed(() => store.supportTicketsActive === false)
    const disabled = computed(
      () =>
        off.value ||
        sending.value ||
        !attachments.ready.value ||
        pending.value ||
        !textRules.value.isValidSync(text.value),
    )
    const readBy = computed(() =>
      selectedLabel.value
        ? t('support.readBy.group', { group: selectedLabel.value })
        : t('support.readBy.none'),
    )

    const submit = async (event: Event) => {
      event.preventDefault()
      if (sending.value || off.value) {
        return
      }
      sending.value = true
      try {
        const { image, fileLink } = await attachments.input()
        const answer = await createSupportTicketMutation({
          text: withFileLink(text.value, fileLink),
          creationGroupId: selected.value,
          matchingVisible: matchingVisible.value,
          image,
        })
        if (image) {
          rememberChatImage(answer?.data.createSupportTicket.image.imageUuid, image.data)
        }
        toastSuccess(t('support.sent'))
        text.value = ''
        attachments.clear()
        matchingVisible.value = false
        emit('sent')
      } catch (error) {
        toastError(supportTicketRefusal(t, error))
      } finally {
        sending.value = false
        // the mark and the menu as the request leaves them -- or the switch that refused it
        pollChatNow()
      }
    }

    const reset = () => {
      text.value = ''
      attachments.clear()
      matchingVisible.value = false
      field.value += 1
    }

    expose({ text, selected, submit })

    return () => (
      <div class='support-form'>
        {off.value ? (
          <I18nText
            keypath='support.off'
            tag='p'
            class={['p-3 bg-white app-box-shadow gradido-border-radius', text.value ? 'mb-3' : '']}
            data-test='support-off'
          >
            {{
              mail: () => (
                <BLink href={`mailto:${CONFIG.COMMUNITY_SUPPORT_MAIL}`}>
                  {CONFIG.COMMUNITY_SUPPORT_MAIL}
                </BLink>
              ),
            }}
          </I18nText>
        ) : null}
        {off.value && !text.value ? null : (
          <BForm
            class='form-style p-3 bg-white app-box-shadow gradido-border-radius'
            onSubmit={submit}
            onReset={reset}
          >
            <BFormGroup
              id='support-creation-group-group'
              class='mb-4'
              label={t('contribution.creationGroup.label')}
              description={readBy.value}
            >
              <ThemedSelect
                modelValue={selected.value}
                options={options.value}
                disabled={pending.value}
                data-test='support-creation-group'
                onUpdate:modelValue={(value: number | null) => {
                  selected.value = value
                }}
              />
            </BFormGroup>
            <MessageAttachments class='mb-3' attachments={attachments} held={sending.value}>
              {{
                default: ({ withClip }: WithClip) => (
                  <ValidatedInput
                    key={field.value}
                    id='support-text'
                    modelValue={text.value}
                    name='text'
                    label={t('support.question')}
                    placeholder={t('support.placeholder')}
                    rules={textRules.value}
                    textarea='true'
                    around={withClip}
                    maxlength={maxLength.value}
                    // what is typed while the request is on its way would be lost with the reset
                    // after it
                    disabled={sending.value}
                    onUpdate:modelValue={(value: string) => {
                      text.value = value
                    }}
                  />
                ),
              }}
            </MessageAttachments>
            <SupportMatchingTick
              id='support-matching'
              modelValue={matchingVisible.value}
              held={sending.value}
              onUpdate:modelValue={(value: boolean) => {
                matchingVisible.value = value
              }}
            />
            <BRow class='mt-4'>
              <BCol>
                <BButton type='reset' variant='secondary' disabled={sending.value}>
                  {t('form.cancel')}
                </BButton>
              </BCol>
              <BCol class='text-end'>
                <BButton
                  type='submit'
                  variant={'gradido' as ButtonVariant}
                  disabled={disabled.value}
                  data-test='support-send'
                >
                  {t('support.send')}
                </BButton>
              </BCol>
            </BRow>
          </BForm>
        )}
      </div>
    )
  },
})
