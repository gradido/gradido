// AI-GENERATED — not an architecture reference
import type { DocumentNode } from 'graphql'
import { defineComponent, type PropType } from 'vue'
import { ChatBubbleImage, type ChatImage } from '@/components/Chat/ChatBubbleImage'
import { openChatImageView } from '@/composables/useChatImages'
import classes from './MessagePicture.module.scss'

/**
 * The picture that goes with a message of a thread, a contribution's or a support request's, or
 * with the words of a request: as in a chat's bubble, a tap shows it large. The page it stands on
 * holds the large view (`<ChatImageView place='page' />`).
 */
export const MessagePicture = defineComponent({
  name: 'MessagePicture',
  props: {
    image: { type: Object as PropType<ChatImage>, required: true },
    /** What hands it out: the query of the thread it belongs to. */
    query: { type: Object as PropType<DocumentNode>, required: true },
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
          query={props.query}
          onOpen={(opener: HTMLElement) =>
            openChatImageView({
              ...props.image,
              who: props.who,
              name: props.name,
              at: props.at,
              caption: props.caption,
              opener,
              query: props.query,
              place: 'page',
            })
          }
        />
      </div>
    )
  },
})
