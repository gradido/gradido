// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { IconType, VariantIcon } from '@/components/ui/VariantIcon'

export type Sign = {
  icon: IconType
  variant: string
}

export type LegendAttrs = { rows: [Sign, string][] }

/** A list of the signs a list's rows carry, each with what it says. */
export class Legend implements m.ClassComponent<LegendAttrs> {
  view({ attrs: { rows } }: m.Vnode<LegendAttrs>) {
    return m(
      'ul',
      rows.map(([sign, text]) => m('li', { key: sign.icon }, m(VariantIcon, sign), ` ${text}`)),
    )
  }
}
