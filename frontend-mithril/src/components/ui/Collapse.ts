import m from 'mithril'
import arrowDownCircle from '~icons/bi/arrow-down-circle'
import arrowUpCircle from '~icons/bi/arrow-up-circle'
import classes from './Collapse.module.css'
import { icon } from './icon'

export interface CollapseAttrs {
  open: boolean
  id?: string
  /** classes of the content: its paddings and margins, which slide with it */
  class?: string
}

/**
 * `children` in a box that slides open and shut with `open`. They are drawn from the first
 * time it opens: a box never opened costs nothing. The button that opens it is the caller's:
 * it says `aria-expanded`, and `aria-controls` with the `id` given here.
 */
export class Collapse implements m.ClassComponent<CollapseAttrs> {
  #wasOpen = false

  view({ attrs, children }: m.Vnode<CollapseAttrs>) {
    this.#wasOpen ||= attrs.open
    return m(
      'div',
      { id: attrs.id, class: `${classes.collapse} ${attrs.open ? classes.open : ''}` },
      m(
        'div',
        { class: classes.clip },
        this.#wasOpen && m('div', { class: attrs.class }, children),
      ),
    )
  }
}

/** The arrow of a row that opens: down while it is shut, up while it is open. */
export function collapseArrow(open: boolean) {
  return m(
    '.collapse-icon.text-end',
    open
      ? icon(arrowUpCircle, { class: 'text-black h1' })
      : icon(arrowDownCircle, { class: 'text-muted h1' }),
  )
}
