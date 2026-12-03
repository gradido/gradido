import m from 'mithril'
import classes from './Breadcrumb.module.css'

/**
 * The page's heading. The box stays without one: below 450px it holds the page out from under
 * the fixed navbar.
 */
export class Breadcrumb implements m.ClassComponent<{ title?: string }> {
  view({ attrs: { title } }: m.Vnode<{ title?: string }>) {
    return m(
      '.page-breadcrumb.breadcrumb.bg-transparent',
      { class: [classes['page-breadcrumb'], title ? '' : 'is-untitled'].join(' ') },
      title ? m('h1', { 'data-test': 'page-title' }, title) : undefined,
    )
  }
}
