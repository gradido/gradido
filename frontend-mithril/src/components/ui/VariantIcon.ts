// AI-GENERATED — not an architecture reference
import m from 'mithril'
import bell from '~icons/bi/bell-fill'
import check from '~icons/bi/check'
import question from '~icons/bi/question'
import trash from '~icons/bi/trash'
import xCircle from '~icons/bi/x-circle'
import { icon } from './icon'
import classes from './VariantIcon.module.css'

const ICONS = { 'bell-fill': bell, check, question, trash, 'x-circle': xCircle }

export type VariantIconAttrs = {
  icon: keyof typeof ICONS
  /** A colour of Bootstrap's: success, danger, … */
  variant: string
}

/** An icon in the colour of a Bootstrap variant. Each icon comes with its first caller. */
export class VariantIcon implements m.ClassComponent<VariantIconAttrs> {
  view({ attrs }: m.Vnode<VariantIconAttrs>) {
    return icon(ICONS[attrs.icon], {
      class: `icon-variant ${classes.icon}`,
      style: `--variant-icon-color: var(--bs-${attrs.variant})`,
    })
  }
}
