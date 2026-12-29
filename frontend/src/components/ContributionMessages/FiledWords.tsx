// AI-GENERATED — not an architecture reference
import type { DocumentNode } from 'graphql'
import { withFileLink } from 'shared/browser'
import { defineComponent, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChatImage } from '@/components/Chat/ChatBubbleImage'
import { MessagePicture } from '@/components/ContributionMessages/MessagePicture'
import { ParseMessage } from '@/components/ContributionMessages/ParseMessage'
import { useWalletStore } from '@/store/useWalletStore'

/**
 * What the member filed, in the row of their contribution or of their support request: the words, a
 * link to files as a card, and the picture under them.
 */
export const FiledWords = defineComponent({
  name: 'FiledWords',
  props: {
    words: { type: String, required: true },
    /** A contribution's, kept beside its words: those the community reads too. */
    fileLink: { type: String as PropType<string | null>, default: null },
    image: { type: Object as PropType<ChatImage | null>, default: null },
    /** What hands out the picture. */
    query: { type: Object as PropType<DocumentNode>, required: true },
    at: { type: String, required: true },
  },
  setup(props) {
    const { t } = useI18n()
    const store = useWalletStore()

    return () => (
      <>
        <ParseMessage
          class='mb-3 text-break word-break'
          message={withFileLink(props.words, props.fileLink)}
          type='DIALOG'
        />
        {props.image ? (
          <MessagePicture
            // a change can bring another one, and each is asked for once, as it comes into sight
            key={props.image.imageUuid}
            class='mb-3'
            image={props.image}
            query={props.query}
            who={t('chatThread.you')}
            name={store.username ?? ''}
            at={props.at}
            caption={props.words}
          />
        ) : null}
      </>
    )
  },
})
