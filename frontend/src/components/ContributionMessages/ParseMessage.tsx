// AI-GENERATED — not an architecture reference
import { BLink } from 'bootstrap-vue-next'
import { type MessagePart, messageParts } from 'shared/browser'
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChatFileCard } from '@/components/Chat/ChatFileCard'
import { useFilters } from '@/composables/useFilters'
import classes from './ParseMessage.module.scss'

/**
 * The text of a thread message as messageParts reads it: links made clickable, a link to files
 * as the chat's card, bold runs bold, nothing of it markup (messages come from users too); for a history entry the date, the amount
 * and the groups it carries around the old text.
 */
export const ParseMessage = defineComponent({
  name: 'ParseMessage',
  props: {
    message: { type: String, required: true },
    type: { type: String, required: true },
  },
  setup(props) {
    const { d, t } = useI18n()
    const { GDD } = useFilters()

    const parsedMessage = computed<MessagePart[]>(() => messageParts(props.message, props.type))

    return () => (
      <div class={['mt-1', 'message-body', classes['message-body']]}>
        {parsedMessage.value.map((part, index) => (
          <span key={index}>
            {part.type === 'link' ? (
              <BLink href={part.text} target='_blank'>
                {part.text}
              </BLink>
            ) : part.type === 'file' ? (
              <span class={['message-file', classes['message-file']]}>
                <ChatFileCard href={part.text} service={part.service} />
              </span>
            ) : part.type === 'bold' ? (
              <strong>{part.text}</strong>
            ) : part.type === 'date' ? (
              <span>
                {part.date ? d(part.date, 'short') : part.text} <br />
              </span>
            ) : part.type === 'amount' ? (
              <span>
                <br /> {GDD(part.text)}
              </span>
            ) : part.type === 'groups' ? (
              <span>
                <br /> {part.text || t('contribution.creationGroup.none')}
              </span>
            ) : (
              part.text
            )}
          </span>
        ))}
      </div>
    )
  },
})
