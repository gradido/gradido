// AI-GENERATED — not an architecture reference
import m from 'mithril'
import type { Sign } from '@/components/ui/Legend'
import { type IconType, VariantIcon } from '@/components/ui/VariantIcon'

/** A round badge, `badge` its colour and form (`text-bg-success rounded-5`), an icon in it. */
export function iconBadge(
  icon: IconType,
  { variant, badge, size }: { variant: string; badge: string; size: string },
) {
  return m(
    'span.b-avatar.badge',
    { class: badge, style: { width: size, height: size } },
    m('span.b-avatar-custom', m(VariantIcon, { icon, variant })),
  )
}

/** A list's round sign of a state: `badge` its colour, named whole (`text-bg-primary`). */
export function statusBadge(sign: Sign, badge: string) {
  return iconBadge(sign.icon, { variant: 'white', badge: `rounded-5 ${badge}`, size: '4.55em' })
}
