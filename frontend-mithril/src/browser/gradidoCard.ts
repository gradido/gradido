// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { avatarLettering } from '@frontend/utils/avatarLettering'
import { cardSlogan } from '@frontend/utils/cardSlogan'
import { gradidoAddress } from '@frontend/utils/gradidoAddress'
import { cardFileName, drawGradidoCard } from '@frontend/utils/gradidoCard'
import { printSheet } from '@frontend/utils/printSheet'
import { COIN_IMAGE_PATH, renderQrCodeCanvas } from '@frontend/utils/qrCode'
import { BASE_PATH } from '@/browser/basePath'
import { t } from '@/i18n'
import type { Member } from '@/schema/Member'

/** What the member chose to have on their card. */
export type CardChoice = {
  contact: string[]
  /** the word "Kontakt" above the lines */
  heading: boolean
  /** else the user name stands in the name's place, and the real one nowhere on the card */
  realName: boolean
}

/** Only a member with a user name has a card: it is in the address printed on it. */
export type CardMember = Member & { alias: string }

// Ten cards on an A4 page: 2 x 85.6 mm and 2 x 19.4 mm of margin are 210 mm, 5 x 54 mm and
// 2 x 13.5 mm are 297. Each card is a picture of its own: a browser prints no background.
const SHEET_STYLE = `
  @page { size: A4; margin: 0 }
  html, body { margin: 0; padding: 0; background: #fff }
  .sheet {
    box-sizing: border-box;
    width: 210mm; height: 297mm; padding: 13.5mm 19.4mm; display: grid;
    grid-template-columns: repeat(2, 85.6mm); grid-template-rows: repeat(5, 54mm);
  }
  .sheet img { width: 85.6mm; height: 54mm; display: block }
`

function nameOnCard({ firstName, lastName, alias }: CardMember, realName: boolean) {
  return realName ? `${firstName ?? ''} ${lastName ?? ''}`.trim() : alias
}

/**
 * The member's card as the address of a picture, 85.6 x 54 mm in the resolution of the print.
 * `avatar`: their picture as JPEG in base64; without one their letters are drawn.
 */
export async function drawCard(
  member: CardMember,
  { contact, heading, realName }: CardChoice,
  avatar: string | null,
): Promise<string> {
  const { alias } = member
  const { host, link } = gradidoAddress(alias)
  const { letters, colorSeed } = avatarLettering(member)
  return drawGradidoCard({
    qrCanvas: await renderQrCodeCanvas(link, BASE_PATH + COIN_IMAGE_PATH),
    name: nameOnCard(member, realName),
    communityLabel: t('community.community'),
    communityName: CONFIG.COMMUNITY_NAME,
    aliasLabel: t('gradido-card.username-label'),
    alias,
    // without the real name it is the name already
    showAliasLine: realName,
    host,
    initials: letters,
    colorSeed,
    picture: avatar ? `data:image/jpeg;base64,${avatar}` : undefined,
    contactHeading: heading ? t('gradido-card.contact') : '',
    contact,
    slogan: cardSlogan(t),
  })
}

/** Hands `card` over as a file, named after the name that is on it: a print shop reads it. */
export function downloadCard(card: string, member: CardMember, realName: boolean) {
  const anchor = document.createElement('a')
  anchor.href = card
  anchor.download = cardFileName(nameOnCard(member, realName))
  anchor.click()
}

/** Opens the print window for a sheet of ten; there it can be saved as a PDF, too. */
export function printCardSheet(card: string) {
  return printSheet({
    style: SHEET_STYLE,
    build: (sheetDocument: Document) => {
      const sheet = sheetDocument.createElement('div')
      sheet.className = 'sheet'
      for (let index = 0; index < 10; index++) {
        const image = sheetDocument.createElement('img')
        image.src = card
        image.alt = ''
        sheet.append(image)
      }
      sheetDocument.body.append(sheet)
    },
  })
}
