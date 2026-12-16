// AI-GENERATED — not an architecture reference
import './App.css'
import m from 'mithril'
import { AdminWayBackBar } from '@/components/layout/AdminWayBackBar'
import { theme } from '@/store/Theme'

export type AppAttrs = {
  /** A page for members: its layout gets the room the wallet's styles give it. */
  requiresAuth: boolean
}

/**
 * What stands around every page: the element the styles are written for -- an `#app` inside
 * the `#app` of index.html, which says `dark-mode` as `body` does --, the page in its layout
 * (`children`, as the row of routes.ts draws it), and the golden edge at the bottom.
 */
export class App implements m.ClassComponent<AppAttrs> {
  view({ attrs: { requiresAuth }, children }: m.Vnode<AppAttrs>) {
    return m(
      '#app',
      { class: theme.dark ? 'dark-mode' : undefined },
      m(AdminWayBackBar),
      m(
        'div',
        { class: requiresAuth ? 'app-content' : undefined },
        children,
        m('.goldrand.position-fixed.fixed-bottom.zindex1000'),
      ),
    )
  }
}
