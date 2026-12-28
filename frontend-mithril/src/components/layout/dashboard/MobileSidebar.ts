import './MobileSidebar.css'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { Sidebar } from './Sidebar'

export type MobileSidebarAttrs = {
  open: boolean
  onclose: () => void
}

/**
 * Holds the page where it is scrolled to, as the old wallet's lock did on a phone: `body` is
 * fixed, moved up by the distance scrolled. Being fixed it is also what the drawer is placed in,
 * so the drawer covers the part of the page in view. Hands back what lets the page go again.
 * Todo: if needed by another module, move into browser folder
 */
function holdPage() {
  const { documentElement: root, body } = document
  const scrolled = root.scrollTop || body.scrollTop
  Object.assign(root.style, { height: '100%', overflow: 'hidden' })
  Object.assign(body.style, {
    top: `-${scrolled}px`,
    width: '100%',
    height: 'auto',
    position: 'fixed',
    overflow: 'hidden',
  })
  return () => {
    Object.assign(root.style, { height: '', overflow: '' })
    Object.assign(body.style, { top: '', width: '', height: '', position: '', overflow: '' })
    scrollTo({ top: scrolled, behavior: 'instant' })
  }
}

/**
 * The menu of a phone, in a drawer from the left over a darkened page; the page behind it does
 * not scroll. It shuts on the darkened page and when a page opens (`DashboardLayout`). Open or
 * shut is the layout's: the opener in the navbar says which.
 */
export class MobileSidebar implements m.ClassComponent<MobileSidebarAttrs> {
  // while open: what lets the page go again
  #letGo?: () => void

  onupdate({ attrs }: m.VnodeDOM<MobileSidebarAttrs>) {
    if (attrs.open && !this.#letGo) {
      this.#letGo = holdPage()
    } else if (!attrs.open && this.#letGo) {
      this.#letGo()
      this.#letGo = undefined
    }
  }

  onremove() {
    this.#letGo?.()
  }

  view({ attrs }: m.Vnode<MobileSidebarAttrs>) {
    return m(
      '#sidebar-mobile.collapse.collapse-horizontal',
      { class: attrs.open ? 'show' : undefined },
      m(
        '.mobile-sidebar-wrapper.py-2',
        {
          // an entry closes it, also the one of the page open, which changes no route
          onclick: (event: Event) => {
            if (event.target instanceof Element && event.target.closest('a')) {
              attrs.onclose()
            }
          },
        },
        m('img.b-img', { src: `${BASE_PATH}/img/svg/lines.png`, loading: 'eager' }),
        m(Sidebar),
      ),
      m('.simple-overlay', { 'data-test': 'mobile-sidebar-overlay', onclick: attrs.onclose }),
    )
  }
}
