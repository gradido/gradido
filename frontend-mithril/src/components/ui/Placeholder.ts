import m from 'mithril'
import { t } from '@/i18n'
import classes from './Placeholder.module.css'

export enum PlaceholderType {
  /** a line of text */
  Line,
  /** a block of `height` */
  Block,
  /** a row of a list: two lines */
  Row,
  /** a row of a list with the member's picture before its two lines */
  PictureRow,
}

/** What a placeholder waits for: a `Resource` for a question to the server, else an `Attempt`. */
export interface Waitable {
  /** the last result: drawn also while a new one is on its way */
  value?: unknown
  isLoading(): boolean
  hasErrors(): boolean
  retry(): unknown
}

export type PlaceholderAttrs = {
  type: PlaceholderType
  width?: string
  height?: string
  /** What is waited for: where its question failed, the placeholder says so and offers to ask again. */
  waitFor: Waitable
}

/**
 * What stands where content is on its way (ARCHITECTURE.md, "Waiting"), in the shape and size
 * of what comes (`PlaceholderType`), so that nothing moves when it is here. Where the question
 * for it failed, a line saying so and "try again" stand instead: a failure is not a wait. For
 * content only: what the member started locks its button (`BusyButton`).
 */
export class Placeholder implements m.ClassComponent<PlaceholderAttrs> {
  #shape({ width, height }: { width?: string; height?: string } = {}, more = '') {
    // nothing to read: what is around it says `aria-busy`
    return m('div', {
      class: `${classes.shape} ${more}`,
      style: { width, height },
      'aria-hidden': 'true',
    })
  }

  view({ attrs, children }: m.CVnode<PlaceholderAttrs>) {
    const { waitFor } = attrs
    if (waitFor.isLoading()) {
      // early exit if a value already exists
      if (waitFor.value) {
        return children
      }
      const busy = { 'aria-busy': 'true' }
      // TODO: does Line work correctly?
      if (attrs.type === PlaceholderType.Line || attrs.type === PlaceholderType.Block) {
        return m('div', busy, this.#shape(attrs))
      }
      const lines = [this.#shape(), this.#shape()]
      return attrs.type === PlaceholderType.PictureRow
        ? m('div', { class: classes.row, ...busy }, [
            this.#shape({}, classes.picture),
            m('div', { class: classes.lines }, lines),
          ])
        : m('div', busy, lines)
    } else if (waitFor.hasErrors()) {
      return m(
        'span.small.text-muted',
        { role: 'status' },
        `${t('wait.failed')} `,
        m(
          'button.btn.btn-link.btn-sm.p-0.align-baseline',
          {
            type: 'button',
            // also where it stands inside a link (a card leading to its page): it only asks again
            onclick: (event: Event) => {
              event.preventDefault()
              event.stopPropagation()
              waitFor.retry()
            },
          },
          t('wait.retry'),
        ),
      )
    } else {
      return children
    }
  }
}
