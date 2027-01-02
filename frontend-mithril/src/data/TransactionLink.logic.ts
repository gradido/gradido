// AI-GENERATED — not an architecture reference
import { d, n, t } from '@/i18n'
import type { Greeting, TransactionLink } from '@/schema'

/**
 * Above about 2,000 characters Windows cuts a mailto link, or hands it to no mail program at all.
 * Percent-encoding makes six characters of a Cyrillic or a Greek letter.
 */
const MAILTO_MAX_LENGTH = 2000

/** What a link is handed on with; a thank-you greeting has its `greeting`. */
export type HandedLink = Pick<TransactionLink, 'amount' | 'memo' | 'link' | 'validUntil'> & {
  greeting?: Greeting | null
}

/**
 * The text a link goes out with, to the person it is for: from `sender`, the link on a line of
 * its own. The warning that whoever holds the link can redeem it is for the sender, not in here.
 * A greeting's says only that one waits: its words stand on the card.
 */
export function linkText(link: HandedLink, sender: string, { withMemo = true } = {}) {
  const waits = t('gdd_per_link.share-line4', { date: d(link.validUntil, 'short') })
  if (link.greeting) {
    const name = link.greeting.recipientName
    return [
      name
        ? t('thank-you-greeting.share.line1-for', { name })
        : t('thank-you-greeting.share.line1'),
      link.link,
      waits,
    ].join('\n')
  }
  return [
    t('gdd_per_link.share-line1', { name: sender, amount: n(link.amount, 'inText') }),
    ...(withMemo ? [t('gdd_per_link.share-line2', { memo: link.memo })] : []),
    t('gdd_per_link.share-line3'),
    link.link,
    waits,
  ].join('\n')
}

// `encodeURIComponent` throws on half an emoji, which a memo cut off in its field can end on
function encoded(text: string) {
  return encodeURIComponent(text.replace(/[\uD800-\uDFFF]/gu, '\uFFFD'))
}

/**
 * The link for the member's own mail program (RFC 6068, lines as CRLF), to `address` where one is
 * known, with a subject and the text; without the memo where the whole would be too long, the memo
 * stands on the link's page.
 */
export function linkMailHref(link: HandedLink, sender: string, address = '') {
  const subject = encoded(
    link.greeting
      ? t('thank-you-greeting.share.email-subject', { name: sender })
      : t('gdd_per_link.email-subject', { name: sender }),
  )
  const href = (text: string) =>
    `mailto:${address.replace(/[%&?# ]/g, encodeURIComponent)}?subject=${subject}&body=${encoded(text.replace(/\r\n|\r|\n/g, '\r\n'))}`
  const whole = href(linkText(link, sender))
  return whole.length > MAILTO_MAX_LENGTH
    ? href(linkText(link, sender, { withMemo: false }))
    : whole
}
