// AI-GENERATED — not an architecture reference
// the face of the handwriting, declared once for every place that sets a line in it
import '@frontend/assets/fonts/caveat/caveat.css'
import './GreetingSheet.css'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import { canWriteByHand } from '@frontend/utils/handwriting'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { failedWithRetry } from '@/components/ui/Placeholder'
import { greetingParts } from '@/data/Redeem.logic'
import { locale, n, t, tSlots } from '@/i18n'
import type { MemberLink } from '@/schema'

export type GreetingSheetAttrs = {
  link: Pick<MemberLink, 'amount' | 'memo' | 'greeting' | 'senderUser' | 'senderAvatar'>
  /** the photo of a greeting that carries one, as an address; null until it has come */
  picture: string | null
  /** the photo did not come: its room offers to ask again */
  onretry?: () => unknown
}

/**
 * The sheet a thank-you arrives on: the words, a fine line, and who thanks with how much. A
 * greeting has its motif or photo above the words, whom it is for, and its first line in
 * handwriting. The sender stands under their user name, never under their real name (NU-021).
 */
export class GreetingSheet implements m.ClassComponent<GreetingSheetAttrs> {
  view({ attrs: { link, picture, onretry } }: m.Vnode<GreetingSheetAttrs>) {
    const { greeting } = link
    // a JavaScript file of the old wallet: typed as nothing in particular
    const sender = String(memberAlias(link.senderUser.alias, link.senderUser.gradidoID))
    const parts = greetingParts(link.memo, greeting?.line)
    return m(
      '.greeting-sheet',
      { 'data-test': 'redeem-thanks-paper' },
      this.#picture(link, sender, picture, onretry),
      m(
        '.greeting-sheet-text',
        { class: greeting ? 'is-greeting' : undefined },
        greeting?.recipientName
          ? m(
              '.greeting-sheet-for',
              { 'data-test': 'redeem-thanks-paper-for' },
              // by the rules of the wallet's language: Turkish "için" is "İÇİN"
              t('thank-you-greeting.for', { name: greeting.recipientName }).toLocaleUpperCase(
                locale,
              ),
            )
          : undefined,
        parts.line
          ? m(
              '.greeting-sheet-line',
              {
                // one letter the handwriting lacks, and the whole line is in the page's font
                class: canWriteByHand(parts.line) ? 'is-by-hand' : undefined,
                'data-test': 'redeem-thanks-paper-line',
              },
              parts.line,
            )
          : undefined,
        parts.words
          ? m(
              '.greeting-sheet-message',
              {
                class: parts.line ? 'is-under-line' : undefined,
                'data-test': 'redeem-thanks-paper-message',
              },
              parts.words,
            )
          : undefined,
        m('.greeting-sheet-rule'),
        m(
          '.greeting-sheet-sender',
          link.senderAvatar
            ? m('img.greeting-sheet-face', {
                src: `data:image/jpeg;base64,${link.senderAvatar}`,
                alt: '',
                'aria-hidden': 'true',
                width: 64,
                height: 64,
              })
            : m(
                'span.greeting-sheet-initial',
                { 'aria-hidden': 'true' },
                (Array.from(sender)[0] ?? '').toUpperCase(),
              ),
          m(
            'span.greeting-sheet-from',
            { 'data-test': 'redeem-thanks-paper-from' },
            tSlots('redeem-thanks.from', {
              name: m('b', sender),
              amount: m('b.greeting-sheet-amount', `${n(link.amount, 'inText')} ${t('GDD-long')}`),
            }),
          ),
        ),
      ),
    )
  }

  // the room is 36 : 25 and stands before the picture has come, so nothing under it moves
  #picture(
    link: GreetingSheetAttrs['link'],
    sender: string,
    picture: string | null,
    onretry?: () => unknown,
  ) {
    const size = { width: THANK_YOU_MOTIF_WIDTH, height: THANK_YOU_MOTIF_HEIGHT }
    if (link.greeting?.hasPicture) {
      return m(
        '.greeting-sheet-picture',
        picture
          ? m('img', {
              src: picture,
              alt: t('thank-you-greeting.photo-of', { name: sender }),
              ...size,
              'data-test': 'redeem-thanks-paper-photo',
            })
          : onretry && failedWithRetry(onretry),
      )
    }
    const motif = thankYouMotif(link.greeting?.motif, t)
    // an <img>, never the SVG inlined: the motifs share the ids of their gradients
    return motif
      ? m(
          '.greeting-sheet-picture',
          m('img', {
            src: BASE_PATH + motif.src,
            alt: motif.name,
            ...size,
            'data-test': 'redeem-thanks-paper-motif',
          }),
        )
      : undefined
  }
}
