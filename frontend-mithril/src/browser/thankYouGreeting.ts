// AI-GENERATED — not an architecture reference
import { cardSlogan } from '@frontend/utils/cardSlogan'
import { isGradidoId, memberAlias } from '@frontend/utils/gradidoAddress'
import {
  drawThankYouGreetingSheet,
  loadImage,
  printThankYouGreetingSheet,
  thankYouGreetingSheetFile,
  thankYouGreetingSheetFileName,
} from '@frontend/utils/thankYouGreetingSheet'
import {
  THANK_YOU_MOTIF_HEIGHT,
  THANK_YOU_MOTIF_WIDTH,
  thankYouMotif,
} from '@frontend/utils/thankYouMotifs'
import { BASE_PATH } from '@/browser/basePath'
import { greetingParts } from '@/data/Redeem.logic'
import { session } from '@/data/Session'
import type { HandedLink } from '@/data/TransactionLink.logic'
import { d, locale, n, t } from '@/i18n'
import type { Greeting } from '@/schema'

export type GreetingLink = HandedLink & { greeting: Greeting }

/** The address of a greeting's picture: its photo where it carries one, otherwise its motif. */
export function greetingPictureOf(greeting: Greeting, photo: string | null) {
  if (greeting.hasPicture) {
    return photo
  }
  const motif = thankYouMotif(greeting.motif, t)
  return motif ? `${BASE_PATH}${motif.src}` : null
}

// "bibi sagt Dir Danke", the name kept apart from the words around it: no line breaks inside them
function whoThanks(name: string) {
  const NAME = '\u0001'
  const [before, after = ''] = t('thank-you-greeting.sheet.from', { name: NAME }).split(NAME)
  const joined = (words: string) => words.trim().replace(/ +/g, '\u00a0')
  return [joined(before), name, joined(after)].filter(Boolean).join(' ')
}

async function drawSheet(link: GreetingLink, photo: string | null) {
  const picture = greetingPictureOf(link.greeting, photo)
  if (link.greeting.hasPicture && !picture) {
    throw new Error('the photo of the greeting did not come')
  }
  const { line, words } = greetingParts(link.memo, link.greeting.line)
  const member = session.getMember()
  const alias = String(memberAlias(member?.alias, member?.gradidoID))
  const name = link.greeting.recipientName
  return drawThankYouGreetingSheet({
    link: link.link,
    picture,
    line: line ?? '',
    // by the rules of the wallet's language: Turkish "için" is "İÇİN"
    forWhom: name ? t('thank-you-greeting.for', { name }).toLocaleUpperCase(locale) : '',
    words,
    // a member without a user name is not named by their ID on paper
    from: isGradidoId(alias) ? '' : whoThanks(alias),
    waits: t('thank-you-greeting.sheet.waits', {
      amount: `${n(link.amount, 'inText')}\u00a0${t('GDD-long')}`,
    }),
    scan: t('thank-you-greeting.sheet.scan', { date: d(link.validUntil, 'short') }),
    slogan: cardSlogan(t),
  })
}

/** The A4 sheet of a greeting, folded into a card: to the printer. */
export async function printGreetingSheet(link: GreetingLink, photo: string | null) {
  printThankYouGreetingSheet(await drawSheet(link, photo))
}

/** The same sheet as a picture file, named after whom it is for. */
export async function greetingSheetFile(link: GreetingLink, photo: string | null) {
  const name = link.greeting.recipientName
  return thankYouGreetingSheetFile(
    await drawSheet(link, photo),
    thankYouGreetingSheetFileName(
      name ? t('thank-you-greeting.list.for', { name }) : t('thank-you-greeting.name'),
    ),
  )
}

const MAIL_PICTURE_WIDTH = 600
const MAIL_PICTURE_HEIGHT = Math.round(
  (MAIL_PICTURE_WIDTH * THANK_YOU_MOTIF_HEIGHT) / THANK_YOU_MOTIF_WIDTH,
)

/**
 * The greeting's picture as a PNG for the clipboard, to be pasted into the mail: a mailto link
 * carries no picture. Of a size mail programs show whole.
 */
export async function greetingMailPicture(source: string): Promise<Blob> {
  const image = await loadImage(source)
  const canvas = document.createElement('canvas')
  canvas.width = MAIL_PICTURE_WIDTH
  canvas.height = MAIL_PICTURE_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('no canvas')
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no picture'))), 'image/png')
  })
}
