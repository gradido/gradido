import m from 'mithril'
import type * as v from 'valibot'
import { t } from '@/i18n'
import type { Resource } from '@/store/Resource'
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

type Attrs = {
  type: PlaceholderType
  width?: string
  height?: string
  /** What is waited for: where its question failed, the placeholder says so and offers to ask again. */
  resource: Resource<v.GenericSchema>
}

/**
 * What stands where content is on its way (ARCHITECTURE.md, "Waiting"), in the shape and size
 * of what comes (`PlaceholderType`), so that nothing moves when it is here. Where the question
 * for it failed, a line saying so and "try again" stand instead: a failure is not a wait. For
 * content only: what the member started locks its button (`BusyButton`).
 */
export class Placeholder implements m.ClassComponent<Attrs> {
  #shape({ width, height }: { width?: string; height?: string } = {}, more = '') {
    // nothing to read: the region that waits says `aria-busy`
    return m('div', {
      class: `${classes.shape} ${more}`,
      style: { width, height },
      'aria-hidden': 'true',
    })
  }

  view({ attrs }: m.Vnode<Attrs>) {
    const { resource } = attrs
    if (resource.failed) {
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
              resource.retry()
            },
          },
          t('wait.retry'),
        ),
      )
    }
    if (attrs.type === PlaceholderType.Line || attrs.type === PlaceholderType.Block) {
      return this.#shape(attrs)
    }
    const lines = m('div', { class: classes.lines }, [this.#shape(), this.#shape()])
    return attrs.type === PlaceholderType.PictureRow
      ? m('div', { class: classes.row }, [this.#shape({}, classes.picture), lines])
      : lines
  }
}
