// AI-GENERATED — not an architecture reference

/**
 * The rules of a thank-you greeting: a transaction link with a motif, a first line and the
 * name of whom it is for.
 *
 * ⛔ Nothing of Node here: the wallet takes the motifs and the two lengths from this file,
 * through `shared/browser` (frontend/src/utils/thankYouMotifs.js,
 * frontend/src/utils/thankYouGreeting.js).
 */

/**
 * The motifs a greeting may carry, by the key the wallet finds the picture under
 * (frontend/public/img/thank-you-greeting/<key>.svg).
 *
 * Plain strings, not a GraphQL enum: a hyphen is no valid enum name, and a wallet older than
 * the server should read a motif it does not know as a text it has no picture for -- not as
 * an answer that fails to validate.
 */
export const THANK_YOU_MOTIFS = [
  'heart-leaves',
  'giving-hands',
  'bouquet',
  'glowing-swirl',
  'morning-light',
] as const

export type ThankYouMotif = (typeof THANK_YOU_MOTIFS)[number]

export const isThankYouMotif = (value: string): value is ThankYouMotif =>
  (THANK_YOU_MOTIFS as readonly string[]).includes(value)

/** A picture by its path below the wallet's address, and its measure. */
export type WalletPicture = { path: string; width: number; height: number }

/**
 * The file a messenger is shown as the preview of a link whose greeting carries this motif
 * (backend/src/data/RedeemPreview.logic.ts): the motif as a JPEG in the measure of a greeting's own
 * picture, 36 : 25 -- the picture of a preview has to be a bitmap, and the motifs are SVGs.
 * The wallet holds the five files beside the SVGs
 * (frontend/public/img/thank-you-greeting/<key>.jpg), and its thankYouPreviewFiles.spec.js
 * holds each against the path and the measure named here.
 */
export const thankYouMotifPreviewFile = (motif: ThankYouMotif): WalletPicture => ({
  path: `/img/thank-you-greeting/${motif}.jpg`,
  width: 1080,
  height: 750,
})

/**
 * The picture the preview of every address of the wallet names (frontend/public/img/), and
 * so the one of a link without a picture of its own.
 */
export const GENERAL_PREVIEW_FILE: WalletPicture = {
  path: '/img/gradido-preview-1200-630.jpg',
  width: 1200,
  height: 630,
}

/**
 * The first line of the card, at most this long. The longest of the twelve suggestions has 62
 * characters in German. The column is wider (migration 0152), so this can move without one.
 */
export const THANK_YOU_LINE_MAX_CHARS = 80

/** "Für wen?": a name written freely, at most this long. */
export const THANK_YOU_RECIPIENT_NAME_MAX_CHARS = 40

/**
 * Whether a text is one line of plain characters: no control character -- a line break and a
 * tab are two -- and neither of Unicode's own line and paragraph separators.
 */
export const isOneLine = (text: string): boolean => !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(text)

/**
 * Whether the memo of the link begins with the line of its greeting: the memo is exactly the
 * line, or the line, ONE line break, and the words after it.
 *
 * The memo is what goes into the booking and stays there; the line stands a second time in
 * the greeting's own row, so that the card can set it in handwriting and show the words under
 * it. Held together here, card and booking cannot say two different things, and the card can
 * cut the line off the memo without guessing where it ends.
 */
export const memoBeginsWithLine = (memo: string, line: string): boolean => {
  if (memo === line) {
    return true
  }
  const words = memo.slice(line.length + 1)
  return memo.startsWith(`${line}\n`) && words.length > 0 && !words.startsWith('\n')
}

/**
 * The address the picture of an open link is served under, followed by `/<code>`
 * (backend/src/server/thankYouGreetingPicture.ts); the wallet builds its address from it.
 */
export const THANK_YOU_GREETING_PICTURE_PATH = '/api/thank-you-greeting-picture'

/**
 * Whether a text has the form of a transaction link's code, as createTransactionLink makes it:
 * 24 hex characters (transactionLinkCode). In either case of letters -- the column compares
 * without regard to it, and the page of a link finds its link either way. The address a picture
 * is served under asks this before it asks the database anything; the wallet builds no address
 * for a text without it.
 */
export const hasFormOfLinkCode = (text: unknown): text is string =>
  typeof text === 'string' && /^[0-9a-f]{24}$/i.test(text)
