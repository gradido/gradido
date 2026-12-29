// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import type { MessageImage } from '@/schema'
import { MessagePicture } from './MessagePicture'
import { messageWords } from './messageWords'
import type { PictureQuery } from './pictureQueries'
import classes from './WordsWithPicture.module.css'

export type WordsWithPictureAttrs = {
  words: string
  /** the kind of a message, as the server names it */
  type?: string
  image: MessageImage | null
  pictureQuery: PictureQuery
  /** the alias of who wrote it, null where the member is gone */
  by?: string | null
  at: Date
  /** of the place of the words, and of the picture's */
  class: string
  pictureClass: string
  'data-test'?: string
}

/**
 * What somebody wrote -- the words of a contribution, of a support request or of a message -- with
 * its links to files as cards, and the picture that goes with it under it; no line for the words
 * where the picture came alone.
 */
export class WordsWithPicture implements m.ClassComponent<WordsWithPictureAttrs> {
  view({
    attrs: {
      words,
      type = 'DIALOG',
      image,
      pictureQuery,
      by,
      at,
      class: more,
      pictureClass,
      'data-test': dataTest,
    },
  }: m.Vnode<WordsWithPictureAttrs>) {
    return [
      words &&
        m(
          '.mt-1.message-body',
          { class: `${classes.words} ${more}`, 'data-test': dataTest },
          messageWords(words, type),
        ),
      image && [
        m(MessagePicture, {
          // another one, after a change, is asked for anew
          key: image.imageUuid,
          class: pictureClass,
          image,
          query: pictureQuery,
          who: by === session.state.member?.alias ? t('chatThread.you') : (by ?? ''),
          name: by ?? '',
          at,
          caption: words,
        }),
      ],
    ]
  }
}
