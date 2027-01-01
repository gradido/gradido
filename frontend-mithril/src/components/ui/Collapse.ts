import m from 'mithril'
import arrowDownCircle from '~icons/bi/arrow-down-circle'
import arrowUpCircle from '~icons/bi/arrow-up-circle'
import classes from './Collapse.module.css'
import { clickable } from './clickable'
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

/**
 * The arrow of a row that opens: down while it is shut, up while it is open. A button to the keys
 * as well; its click opens the row once, not again through a row that opens on a click itself.
 */
export function collapseArrow(
  open: boolean,
  ontoggle: () => void,
  label: string,
  controls?: string,
) {
  return m(
    '.collapse-icon.text-end',
    // the icon is hidden from screen readers: the name and the state are said here
    {
      ...clickable(ontoggle),
      onclick: (event: MouseEvent) => {
        event.stopPropagation()
        ontoggle()
      },
      'aria-label': label,
      'aria-expanded': String(open),
      'aria-controls': controls,
    },
    open
      ? icon(arrowUpCircle, { class: 'text-black h1' })
      : icon(arrowDownCircle, { class: 'text-muted h1' }),
  )
}
