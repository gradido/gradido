// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { VariantIcon } from '@/components/ui/VariantIcon'

export type Sign = {
  icon: 'bell-fill' | 'question' | 'check' | 'x-circle' | 'trash'
  variant: string
}

/** A list of the signs a list's rows carry, each with what it says. */
export class Legend implements m.ClassComponent<{ rows: [Sign, string][] }> {
  view({ attrs: { rows } }: m.Vnode<{ rows: [Sign, string][] }>) {
    return m(
      'ul',
      rows.map(([sign, text]) => m('li', { key: sign.icon }, m(VariantIcon, sign), ` ${text}`)),
    )
  }
}
