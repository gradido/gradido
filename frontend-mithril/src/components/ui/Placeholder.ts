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
export interface Waitable<T = unknown> {
  /** the last result: drawn also while a new one is on its way */
  value?: T
  isLoading(): boolean
  hasErrors(): boolean
  retry(): unknown
}

export type PlaceholderAttrs<T> = {
  type: PlaceholderType
  width?: string
  height?: string
  /** What is waited for: where its question failed, the placeholder says so and offers to ask again. */
  waitFor: Waitable<T>
  /** What stands in its place once `waitFor` holds a value: drawn only then, with that value. */
  content: (value: T) => m.Children
}

/**
 * What stands where content is on its way (ARCHITECTURE.md, "Waiting"), in the shape and size
 * of what comes (`PlaceholderType`), so that nothing moves when it is here. Where the question
 * for it failed, a line saying so and "try again" stand instead: a failure is not a wait. For
 * content only: what the member started locks its button (`BusyButton`).
 */
export class Placeholder<T> implements m.ClassComponent<PlaceholderAttrs<T>> {
  #shape({ width, height }: { width?: string; height?: string } = {}, more = '') {
    // nothing to read: what is around it says `aria-busy`
    return m('div', {
      class: `${classes.shape} ${more}`,
      style: { width, height },
      'aria-hidden': 'true',
    })
  }

  view({ attrs }: m.CVnode<PlaceholderAttrs<T>>) {
    const { waitFor } = attrs
    // a last value is drawn, also while a new one is on its way or after its question failed;
    // as a fragment, so that it is created anew and not patched over the shape's div (its
    // `oncreate` runs: the map is made there)
    if (waitFor.value !== undefined) {
      return [attrs.content(waitFor.value)]
    }
    if (waitFor.isLoading()) {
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
    }
    return waitFor.hasErrors() ? failedWithRetry(() => waitFor.retry()) : null
  }
}

/** What stands where content did not come: a short line saying so, and "try again". */
export function failedWithRetry(retry: () => unknown) {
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
          retry()
        },
      },
      t('wait.retry'),
    ),
  )
}
