// AI-GENERATED — not an architecture reference
import './listedWords.css'
import m from 'mithril'
import { icon } from '@/components/icon'
import type { MessageImage } from '@/data/Contribution.schema'
import { t } from '@/i18n'
import imageIcon from '~icons/mdi/image'
import { MessagePicture } from './MessagePicture'
import { messageWords } from './messageWords'
import type { PictureQuery } from './pictureQueries'

interface Listed {
  /** with the link to its files, which shows as a card */
  words: string
  image: MessageImage | null
  query: PictureQuery
  /** who handed it in, by name */
  name: string
  /** the row can be opened and is not: its picture is only a sign that there is one */
  folded: boolean
}

/** The words of a listed contribution or support request, and the picture that goes with them. */
export function listedWords({ words, image, query, name, folded }: Listed) {
  return [
    m(
      '.listed-words',
      { class: folded ? 'folded' : '', 'data-test': 'listed-words' },
      messageWords(words, 'DIALOG'),
    ),
    // by its key: a list read anew can bring another one, and each is asked for once
    image && !folded ? [m(MessagePicture, { key: image.imageUuid, image, query, name })] : null,
    image && folded
      ? m('small.text-muted', { 'data-test': 'listed-picture-sign' }, [
          icon(imageIcon, { 'aria-hidden': 'true' }),
          ` ${t('picture.word')}`,
        ])
      : null,
  ]
}
