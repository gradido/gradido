// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { t } from '@/i18n'

/** The groups a row is filed in, or that it is in none. */
export function groupLine(label: string) {
  return m(
    '.mt-3.fw-bold',
    label
      ? m('span', label)
      : m('span.fw-normal.fst-italic.text-muted', t('contribution.creationGroup.none')),
  )
}
