import m from 'mithril'
import { clickable } from '@/components/ui/clickable'
import { icon } from '@/components/ui/icon'
import arrowDownCircle from '~icons/bi/arrow-down-circle'
import arrowUpCircle from '~icons/bi/arrow-up-circle'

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
