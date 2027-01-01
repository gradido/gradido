import m from 'mithril'
import { GdtBalanceResult } from 'shared/browser'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { formatGdtForView } from '@/components/ui/viewHelper'
import { Resource } from '@/data/Resource'
import { SessionStateType, session } from '@/data/Session'
import { t } from '@/i18n'

export type GDTBalanceValueAttrs = {
  balance: Resource<GdtBalanceResult>
}

export class GDTBalanceValue implements m.ClassComponent<GDTBalanceValueAttrs> {
  view({ attrs: { balance } }: m.CVnode<GDTBalanceValueAttrs>) {
    const hidden = session.state.member?.hideAmountGDT === true

    // GDT is none of the long-lived sign-in's business (backend LITE_RIGHTS): hidden as by the eye
    if (hidden || session.getSessionStateType() !== SessionStateType.Full) {
      return m('span.fw-bold.gradido-global-color-accent', t('asterisks'))
    }

    return m(Placeholder<GdtBalanceResult>, {
      type: PlaceholderType.Line,
      width: '8rem',
      waitFor: balance,
      content: ({ balanceGDT }) =>
        balanceGDT == null
          ? m('span.text-muted', t('gdt.not-reachable'))
          : m('span.fw-bold.gradido-global-color-accent', formatGdtForView(balanceGDT)),
    })
  }
}
