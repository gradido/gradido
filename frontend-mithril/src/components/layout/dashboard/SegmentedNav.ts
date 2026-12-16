// AI-GENERATED — not an architecture reference
import './SegmentedNav.css'
import m from 'mithril'

export type SegmentedNavItem = { route: string; label: string; icon: m.Children }

export type SegmentedNavAttrs = { items: SegmentedNavItem[] }

/**
 * Links to the parts of a page as segments of a grey track, the one of the route shown in
 * green. Beneath it the room the old wallet's empty tab bar took (bootstrap-vue-next's
 * `noNavStyle`), for the same distance to what follows.
 */
export class SegmentedNav implements m.ClassComponent<SegmentedNavAttrs> {
  view({ attrs: { items } }: m.Vnode<SegmentedNavAttrs>) {
    const path = m.route.get()
    return [
      m(
        'nav.segmented-nav.rounded-26.d-flex.mx-xl-6.mx-lg-5.shadow.justify-content-between',
        items.map((item) =>
          m(
            m.route.Link,
            {
              key: item.route,
              href: item.route,
              class: `btn btn-md btn-link segmented-nav-link ${path.startsWith(item.route) ? 'is-active' : ''}`,
            },
            item.icon,
            ` ${item.label}`,
          ),
        ),
      ),
      // 8px: the empty nav of `BTabs`, its three tab buttons with nothing in them
      m('.mt-3', { style: { height: '8px' } }),
    ]
  }
}
