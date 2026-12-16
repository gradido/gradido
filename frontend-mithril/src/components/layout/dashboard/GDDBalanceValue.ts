import m from 'mithril'
import { BalanceResult } from 'shared/browser'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { formatGddForView } from '@/components/ui/viewHelper'
import { Resource } from '@/data/Resource'
import { session } from '@/data/Session'
import { t } from '@/i18n'

export type GDDBalanceValueAttrs = {
  balance: Resource<BalanceResult>
}

export class GDDBalanceValue implements m.ClassComponent<GDDBalanceValueAttrs> {
  view({ attrs: { balance } }: m.CVnode<GDDBalanceValueAttrs>) {
    const hidden = session.state.member?.hideAmountGDD === true
    if (hidden) {
      return m('span.fw-bold.gradido-global-color-accent', t('asterisks'))
    }
    return m(
      Placeholder,
      {
        type: PlaceholderType.Line,
        width: '8rem',
        resource: balance,
      },
      m(
        'span.fw-bold.gradido-global-color-accent',
        balance.value ? formatGddForView(Number(balance.value.balance)) : 'unexpected error',
      ),
    )
  }
}
