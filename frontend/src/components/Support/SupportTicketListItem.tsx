// AI-GENERATED — not an architecture reference
import { useApolloClient, useMutation } from '@vue/apollo-composable'
import {
  BAvatar,
  BButton,
  BCol,
  BCollapse,
  BRow,
  type ButtonVariant,
  type ColorVariant,
} from 'bootstrap-vue-next'
import { computed, defineComponent, type PropType, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChatImage } from '@/components/Chat/ChatBubbleImage'
import { ContributionMessagesList } from '@/components/ContributionMessages/ContributionMessagesList'
import type { ContributionMessage } from '@/components/ContributionMessages/ContributionMessagesListItem'
import { MessagePicture } from '@/components/ContributionMessages/MessagePicture'
import { ParseMessage } from '@/components/ContributionMessages/ParseMessage'
import contributionRowClasses from '@/components/Contributions/ContributionListItem.module.scss'
import { SupportMatchingTick } from '@/components/Support/SupportMatchingTick'
import { CollapseIcon } from '@/components/TransactionRows/CollapseIcon'
import { VariantIcon } from '@/components/VariantIcon'
import { rememberChatImage } from '@/composables/useChatImages'
import { fetchMemberAvatars } from '@/composables/useMemberAvatars'
import { useAppToast } from '@/composables/useToast'
import {
  closeSupportTicket,
  createSupportTicketMessage,
  listSupportTicketMessages,
  setSupportTicketMatchingVisible,
  supportTicketImage,
} from '@/graphql/supportTickets.graphql'
import { useWalletStore } from '@/store/useWalletStore'
import { creationGroupLabel } from '@/utils/creationGroupLabel'
import { type ChosenPicture, pictureInput } from '@/utils/messagePicture'
import { supportTicketRefusal } from '@/utils/supportTicketRefusal'
import { SUPPORT_TICKET_SIGNS } from '@/utils/supportTicketStatus'
import { MESSAGE_MAX_CHARS } from '@/validationSchemas'
import IBiChatDots from '~icons/bi/chat-dots'
import classes from './SupportTicketListItem.module.scss'

/** A row of `listSupportTickets`: the list hands every field of it to this item by name. */
export type SupportTicketRow = {
  id: number
  text: string
  status: string
  createdAt: string
  creationGroupTag: string | null
  creationGroupName: string | null
  matchingVisible: boolean
  image: ChatImage | null
}

// The member writes into an open request, one with a question back and a closed one -- writing
// opens it again --, never into a deleted one (SUA-010).
const REPLY_STATES = ['OPEN', 'IN_PROGRESS', 'CLOSED']
const CLOSABLE = ['OPEN', 'IN_PROGRESS']

/**
 * One of the member's own requests, in the form of a contribution's row. Its thread is asked for
 * when the member opens it -- unlike a contribution's, which comes with the list --, and again
 * when the list reports another state for it.
 */
export const SupportTicketListItem = defineComponent({
  name: 'SupportTicketListItem',
  props: {
    id: { type: Number, required: true },
    text: { type: String, required: true },
    status: { type: String, required: true },
    createdAt: { type: String, required: true },
    creationGroupTag: { type: String as PropType<string | null>, default: null },
    creationGroupName: { type: String as PropType<string | null>, default: null },
    matchingVisible: { type: Boolean, default: false },
    image: { type: Object as PropType<ChatImage | null>, default: null },
    messagesVisible: { type: Boolean, default: false },
  },
  /** `ticket-changed` may carry what to do once the list was read anew. */
  emits: ['toggle-messages-visible', 'ticket-changed'],
  setup(props, { emit, expose }) {
    const { t, d } = useI18n()
    const { toastError, toastSuccess } = useAppToast()
    const store = useWalletStore()
    // a full thread names the support's address while new requests are switched off (K5)
    const refusal = (error: unknown) =>
      supportTicketRefusal(t, error, store.supportTicketsActive === false)
    const { client: apolloClient } = useApolloClient()
    const { mutate: createMessageMutation } = useMutation(createSupportTicketMessage)
    const { mutate: closeMutation } = useMutation(closeSupportTicket)
    const { mutate: matchingMutation } = useMutation(setSupportTicketMatchingVisible)

    const localStatus = ref(props.status)
    watch(
      () => props.status,
      (status) => {
        localStatus.value = status
      },
    )
    const sign = computed(
      () => SUPPORT_TICKET_SIGNS[localStatus.value] ?? SUPPORT_TICKET_SIGNS.OPEN,
    )
    const groupLabel = computed(() =>
      props.creationGroupTag
        ? creationGroupLabel({ tag: props.creationGroupTag, name: props.creationGroupName })
        : '',
    )
    const hasThread = computed(() => localStatus.value !== 'DELETED')
    const closable = computed(() => CLOSABLE.includes(localStatus.value))

    const messages = ref<ContributionMessage[]>([])
    // Only the answer to the newest question is taken: a thread asked for again (another state
    // from the list) must not be overwritten by the answer to the question before.
    let asked = 0
    const loadThread = async () => {
      const question = ++asked
      try {
        const answer = await apolloClient.query({
          query: listSupportTicketMessages,
          variables: { supportTicketId: props.id },
          fetchPolicy: 'network-only',
          // Each read its own request: Apollo would otherwise hand a read after a reply the
          // answer of an identical one still on its way -- the one without the reply.
          context: { queryDeduplication: false },
        })
        if (question !== asked) {
          return
        }
        messages.value = answer.data.listSupportTicketMessages
        // The faces of the thread's authors in one go, once the thread is there (the thread's
        // own pieces never ask). Best effort: nobody loses a thread over a portrait.
        fetchMemberAvatars(
          apolloClient,
          messages.value.map((message) => ({
            gradidoID: message.userGradidoID,
            communityUuid: message.userCommunityUuid,
            avatarUpdatedAt: message.userAvatarUpdatedAt,
          })),
        )
      } catch (error) {
        if (question === asked) {
          toastError(refusal(error))
        }
      }
    }

    watch(
      () => props.messagesVisible,
      (visible) => {
        if (visible) {
          loadThread()
        }
      },
      { immediate: true },
    )
    watch(
      () => props.status,
      (status) => {
        // A deleted request shows no thread: what was loaded goes, and so does any answer
        // still on its way.
        if (status === 'DELETED') {
          asked += 1
          messages.value = []
          return
        }
        if (props.messagesVisible) {
          loadThread()
        }
      },
    )

    /** What the thread's reply field sends: the member's words in this request, and a picture. */
    const send = async (
      message: string,
      chosen: ChosenPicture | null,
    ): Promise<ContributionMessage> => {
      try {
        const image = await pictureInput(chosen)
        const answer = await createMessageMutation({ supportTicketId: props.id, message, image })
        const sent = answer?.data.createSupportTicketMessage
        if (image) {
          rememberChatImage(sent.image.imageUuid, image.data)
        }
        return sent
      } catch (error) {
        throw new Error(refusal(error))
      }
    }

    // The reply shows at once; then the thread is asked for again. A read still on its way left
    // before the reply and would come back without it -- the new read drops it, and its answer
    // holds the history and the reply alike.
    const addMessage = (message: ContributionMessage) => {
      messages.value = [...messages.value, message]
      localStatus.value = 'OPEN'
      loadThread()
      emit('ticket-changed')
    }

    const closing = ref(false)
    const close = async () => {
      if (closing.value) {
        return
      }
      closing.value = true
      try {
        await closeMutation({ supportTicketId: props.id })
        toastSuccess(t('support.closed'))
        localStatus.value = 'CLOSED'
      } catch (error) {
        toastError(refusal(error))
      } finally {
        closing.value = false
        emit('ticket-changed')
      }
    }

    // The tick as pressed, until the list was read anew after the write: one read before it may
    // still come in after it. With the request the leave ends, and one opened again starts without.
    const pressed = ref<boolean | null>(null)
    let presses = 0
    watch(
      () => props.status,
      (status) => {
        if (!CLOSABLE.includes(status)) {
          pressed.value = null
        }
      },
    )
    const ticking = ref(false)
    const setMatchingVisible = async (visible: boolean) => {
      if (ticking.value) {
        return
      }
      ticking.value = true
      const press = ++presses
      pressed.value = visible
      try {
        await matchingMutation({ supportTicketId: props.id, matchingVisible: visible })
      } catch (error) {
        pressed.value = null
        toastError(refusal(error))
      } finally {
        ticking.value = false
        emit('ticket-changed', () => {
          if (press === presses) {
            pressed.value = null
          }
        })
      }
    }

    const toggleMessages = () => emit('toggle-messages-visible')

    // The row's actions look as a contribution's do; role and keys make them reachable and usable
    // from the keyboard as well.
    const keyboardAction = (action: () => void) => ({
      role: 'button',
      tabindex: 0,
      class: classes.action,
      onKeydown: (event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          action()
        }
      },
    })

    expose({ localStatus, messages, close, addMessage })

    return () => (
      <div
        class={[
          'support-ticket-list-item',
          contributionRowClasses['contribution-list-item'],
          'bg-white app-box-shadow gradido-border-radius pt-3 px-3',
        ]}
      >
        <BRow>
          <BCol cols='3' lg='2' md='2'>
            <BAvatar rounded='lg' variant={sign.value.variant as ColorVariant} size='4.55em'>
              <VariantIcon icon={sign.value.icon} variant='white' />
            </BAvatar>
          </BCol>
          <BCol>
            <div class='small text-muted' data-test='support-ticket-number'>
              {t('support.number', { number: props.id })}
            </div>
            <div class='small'>{d(new Date(props.createdAt), 'short')}</div>
            <div class='mt-3 fw-bold'>
              {groupLabel.value ? (
                <span>{groupLabel.value}</span>
              ) : (
                <span class='fw-normal fst-italic text-muted'>
                  {t('contribution.creationGroup.none')}
                </span>
              )}
            </div>
            <ParseMessage class='mb-3 text-break word-break' message={props.text} type='DIALOG' />
            {props.image ? (
              <MessagePicture
                class='mb-3'
                image={props.image}
                query={supportTicketImage}
                who={t('chatThread.you')}
                name={store.username ?? ''}
                at={props.createdAt}
                caption={props.text}
              />
            ) : null}
            {localStatus.value === 'IN_PROGRESS' ? (
              <div
                {...keyboardAction(toggleMessages)}
                class='text-danger pointer hover-font-bold mb-3'
                data-test='support-answer-question'
                onClick={toggleMessages}
              >
                {t('support.answerQuestion')} <br /> {t('answerNow')}
              </div>
            ) : null}
            {closable.value ? (
              <SupportMatchingTick
                id={`support-matching-${props.id}`}
                modelValue={pressed.value ?? props.matchingVisible}
                held={ticking.value}
                onUpdate:modelValue={setMatchingVisible}
              />
            ) : null}
          </BCol>
          <BCol cols='12' md='1' lg='1' class='text-end align-items-center'>
            {hasThread.value ? (
              <div {...keyboardAction(toggleMessages)} onClick={toggleMessages}>
                <CollapseIcon class='text-end' visible={props.messagesVisible} />
              </div>
            ) : null}
          </BCol>
        </BRow>
        {hasThread.value ? (
          <BRow class={['p-2 align-items-center', classes.actions]}>
            <BCol cols='8' class='text-center'>
              {closable.value ? (
                // The button of "Abschicken": a check with a word beneath it, as a contribution's
                // actions look, read as the request's state, not as something to press (SUA-030).
                <BButton
                  variant={'gradido' as ButtonVariant}
                  disabled={closing.value}
                  data-test='support-ticket-done'
                  onClick={close}
                >
                  {t('support.done')}
                </BButton>
              ) : null}
            </BCol>
            {/* the chat in the last third, where a contribution's row has it */}
            <BCol cols='4' class='text-center'>
              <div
                {...keyboardAction(toggleMessages)}
                class='pointer d-flex flex-column align-items-center'
                data-test='support-ticket-chat'
                onClick={toggleMessages}
              >
                <IBiChatDots />
                <div>{t('Chat')}</div>
              </div>
            </BCol>
          </BRow>
        ) : null}
        <BCollapse modelValue={props.messagesVisible && hasThread.value}>
          <ContributionMessagesList
            messages={messages.value}
            status={localStatus.value}
            contributionId={props.id}
            replyStates={REPLY_STATES}
            send={send}
            maxLength={MESSAGE_MAX_CHARS}
            pictureQuery={supportTicketImage}
            onClose-messages-list={toggleMessages}
            onAdd-contribution-message={addMessage}
          />
        </BCollapse>
        <div class='pb-3' />
      </div>
    )
  },
})
