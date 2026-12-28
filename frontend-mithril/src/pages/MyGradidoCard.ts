// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { GradidoAddressCopy } from '@/components/member/GradidoAddressCopy'
import { OwnCodeView } from '@/components/qrCode/OwnCodeView'
import { session } from '@/data/Session'
import { t } from '@/i18n'

/**
 * The member's own Gradido card, without the paper: who scans it lands on their public page, and
 * sends to them from there.
 */
export class MyGradidoCard implements m.ClassComponent {
  view() {
    const { member } = session
    if (!member) {
      return undefined
    }
    const alias = member.alias ?? member.gradidoID
    return m(
      OwnCodeView,
      {
        title: t('pageTitle.my-gradido-card'),
        link: `${new URL(`/u/${encodeURIComponent(alias)}`, CONFIG.COMMUNITY_URL)}`,
      },
      m('.small.mt-3', m(GradidoAddressCopy, { alias })),
      m('.fs-5.mt-4', t('my-codes.gradido-card.hint')),
    )
  }
}
