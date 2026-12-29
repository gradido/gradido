// AI-GENERATED — not an architecture reference
import { defineComponent, type PropType } from 'vue'
import { ChatBubbleImage, type ChatImage } from '@/components/Chat/ChatBubbleImage'
import { openChatImageView } from '@/composables/useChatImages'
import { supportTicketImage } from '@/graphql/supportTickets.graphql'
import classes from './MessagePicture.module.scss'

/**
 * The picture that goes with the words of a support request or of a message in its thread: as in
 * a chat's bubble, a tap shows it large. The page it stands on holds the large view
 * (`<ChatImageView place='page' />`).
 */
export const MessagePicture = defineComponent({
  name: 'MessagePicture',
  props: {
    image: { type: Object as PropType<ChatImage>, required: true },
    /** Who sent it, as the large view names them -- "Du" for the member's own. */
    who: { type: String, required: true },
    /** The same by name, for the view's title. */
    name: { type: String, required: true },
    at: { type: String, required: true },
    caption: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={classes.place}>
        <ChatBubbleImage
          image={props.image}
          query={supportTicketImage}
          onOpen={(opener: HTMLElement) =>
            openChatImageView({
              ...props.image,
              who: props.who,
              name: props.name,
              at: props.at,
              caption: props.caption,
              opener,
              query: supportTicketImage,
              place: 'page',
            })
          }
        />
      </div>
    )
  },
})
