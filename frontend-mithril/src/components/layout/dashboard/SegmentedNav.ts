// AI-GENERATED — not an architecture reference
import './SegmentedNav.css'
import m from 'mithril'

/** A part of the page at its own address, or a part of a form: chosen on a press. */
export type SegmentedNavItem = { label: string; icon: m.Children } & (
  | { route: string }
  | { key: string; active: boolean; onclick: () => void }
)

export type SegmentedNavAttrs = {
  items: SegmentedNavItem[]
  /** inside a form: its own room beneath, not the one of the old tab bar */
  class?: string
  style?: Record<string, string>
  spacer?: boolean
}

/**
 * Links to the parts of a page as segments of a grey track, the one of the route shown in
 * green. Beneath it the room the old wallet's empty tab bar took (bootstrap-vue-next's
 * `noNavStyle`), for the same distance to what follows.
 */
export class SegmentedNav implements m.ClassComponent<SegmentedNavAttrs> {
  view({ attrs: { items, spacer = true, ...nav } }: m.Vnode<SegmentedNavAttrs>) {
    const path = m.route.get()
    return [
      m(
        'nav.segmented-nav.rounded-26.d-flex.mx-xl-6.mx-lg-5.shadow.justify-content-between',
        nav,
        items.map((item) => {
          const content = [item.icon, ` ${item.label}`]
          const link = 'btn btn-md btn-link segmented-nav-link'
          if ('route' in item) {
            const active = path.startsWith(item.route) ? 'is-active' : ''
            return m(
              m.route.Link,
              { key: item.route, href: item.route, class: `${link} ${active}` },
              content,
            )
          }
          return m(
            'button',
            {
              key: item.key,
              type: 'button',
              class: `${link} ${item.active ? 'is-active' : ''}`,
              'aria-pressed': String(item.active),
              onclick: item.onclick,
            },
            content,
          )
        }),
      ),
      // 8px: the empty nav of `BTabs`, its three tab buttons with nothing in them
      spacer && m('.mt-3', { style: { height: '8px' } }),
    ]
  }
}
