// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { avatarLettering } from '@frontend/utils/avatarLettering'
import { gradidoAddress, memberAlias } from '@frontend/utils/gradidoAddress'
import { chequeFileName, drawCheque, renderQrCodeCanvas } from 'shared/browser'
import { session } from '@/data/Session'
import type { HandedLink } from '@/data/TransactionLink.logic'
import { d, n, t } from '@/i18n'

/** The link as a cheque from the member, to hand over on paper: a picture's address. */
export async function thankYouCheque(link: HandedLink) {
  const member = session.getMember()
  const alias = String(memberAlias(member?.alias, member?.gradidoID))
  const { letters, colorSeed } = avatarLettering({
    alias: member?.alias,
    firstName: member?.firstName,
    lastName: member?.lastName,
  })
  return drawCheque({
    kind: 'thankYou',
    name: CONFIG.COMMUNITY_NAME,
    host: gradidoAddress(alias).host,
    alias,
    portrait: member?.avatar ? `data:image/jpeg;base64,${member.avatar}` : null,
    initials: letters,
    colorSeed,
    headline: `${alias} ${t('transaction-link.send_you')} ${n(link.amount, 'inText')} Gradido.`,
    memo: link.memo,
    hintLine: t('thank-you-cheque.scan-qr'),
    validLine: t('thank-you-cheque.valid-until', { date: d(link.validUntil, 'short') }),
    qrCanvas: await renderQrCodeCanvas(link.link),
  })
}

/** The cheque downloaded as a picture; drawn where it is not drawn yet. */
export async function downloadThankYouCheque(link: HandedLink, drawn?: string) {
  const anchor = document.createElement('a')
  anchor.href = drawn ?? (await thankYouCheque(link))
  anchor.download = chequeFileName(link.memo, link.amount)
  anchor.click()
}
