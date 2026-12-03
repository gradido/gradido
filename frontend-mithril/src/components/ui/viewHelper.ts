import { n } from '@/i18n'

// as the old wallet's filter: a sign before what is not negative, a wide minus before what is
export function formatGddForView(amount: number) {
  return `${amount >= 0 ? '+ ' : ''}${n(amount, 'decimal').replace('-', '− ')} GDD`
}

export function formatGdtForView(amount: number) {
  return `${n(amount, 'decimal')} GDT`
}
