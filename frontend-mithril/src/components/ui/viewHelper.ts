import m from 'mithril'
import { n } from '@/i18n'

// as the old wallet's filter: a sign before what is not negative, a wide minus before what is
export function formatGddForView(amount: number) {
  return `${amount >= 0 ? '+ ' : ''}${n(amount, 'decimal').replace('-', '− ')} GDD`
}

export function formatGdtForView(amount: number) {
  return `${n(amount, 'decimal')} GDT`
}

export function maybePrependLink(href: string | null | undefined, children: m.Children) {
  if (href) {
    return m(m.route.Link, { href }, children)
  }
  return children
}
