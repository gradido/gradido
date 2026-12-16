// AI-GENERATED — not an architecture reference
import m from 'mithril'
import classes from './RightSide.module.css'

/**
 * The column that explains the page beside it: what to write, what the signs of a list say
 * (`children`, which the page's row in routes.ts hands the layout). On the desk to the right; on
 * a phone the same frame stands above the page, its words hidden there.
 */
export class RightSide implements m.ClassComponent {
  view({ children }: m.Vnode) {
    return m(
      '.right-side.mt-3.mt-lg-0',
      { class: classes['right-side'] },
      m('.container', m('.contribution-info.d-none.d-lg-block', children)),
    )
  }
}
