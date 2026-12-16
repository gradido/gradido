import m from 'mithril'
import classes from './Breadcrumb.module.css'

export type BreadcrumbAttrs = { title?: string }

/**
 * The page's heading. The box stays without one: below 450px it holds the page out from under
 * the fixed navbar.
 */
export class Breadcrumb implements m.ClassComponent<BreadcrumbAttrs> {
  view({ attrs: { title } }: m.Vnode<BreadcrumbAttrs>) {
    return m(
      '.page-breadcrumb.breadcrumb.bg-transparent',
      { class: [classes['page-breadcrumb'], title ? '' : 'is-untitled'].join(' ') },
      title ? m('h1', { 'data-test': 'page-title' }, title) : undefined,
    )
  }
}
