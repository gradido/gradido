// AI-GENERATED — not an architecture reference
import m from 'mithril'
import balloonHeart from '~icons/bi/balloon-heart'
import bell from '~icons/bi/bell-fill'
import check from '~icons/bi/check'
import dropletHalf from '~icons/bi/droplet-half'
import gift from '~icons/bi/gift'
import heart from '~icons/bi/heart'
import link45deg from '~icons/bi/link-45deg'
import personCheck from '~icons/bi/person-check'
import question from '~icons/bi/question'
import trash from '~icons/bi/trash'
import xCircle from '~icons/bi/x-circle'
import cards from '~icons/tabler/cards'
import { icon } from './icon'
import classes from './VariantIcon.module.css'

export enum IconType {
  balloonHeart,
  bellFill,
  cards,
  check,
  dropletHalf,
  gift,
  heart,
  link45deg,
  personCheck,
  question,
  trash,
  xCircle,
}
const ICONS = {
  [IconType.balloonHeart]: balloonHeart,
  [IconType.bellFill]: bell,
  [IconType.cards]: cards,
  [IconType.check]: check,
  [IconType.dropletHalf]: dropletHalf,
  [IconType.gift]: gift,
  [IconType.heart]: heart,
  [IconType.link45deg]: link45deg,
  [IconType.personCheck]: personCheck,
  [IconType.question]: question,
  [IconType.trash]: trash,
  [IconType.xCircle]: xCircle,
}

export type VariantIconAttrs = {
  icon: IconType
  /** A colour of Bootstrap's: success, danger, … */
  variant: string
  class?: string
}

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

/** An icon in the colour of a Bootstrap variant. Each icon comes with its first caller. */
export class VariantIcon implements m.ClassComponent<VariantIconAttrs> {
  view({ attrs }: m.Vnode<VariantIconAttrs>) {
    return icon(ICONS[attrs.icon], {
      class: `icon-variant ${classes.icon} ${attrs.class ?? ''}`,
      style: `--variant-icon-color: var(--bs-${attrs.variant})`,
    })
  }
}
