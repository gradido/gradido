// AI-GENERATED — not an architecture reference
import './ToolHead.css'
import m from 'mithril'
import { backOrOverview } from '@/browser/back'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import arrowLeft from '~icons/mdi/arrow-left'

export type ToolHeadAttrs = {
  /** below the arrow; the desk has it in the layout's heading */
  title?: string
}

/**
 * The head of a page that has a phone's screen to itself (`bare: 'phone'`): the arrow back, the
 * only way out there, and across from it the buttons handed in as children.
 */
export class ToolHead implements m.ClassComponent<ToolHeadAttrs> {
  view({ attrs: { title }, children }: m.Vnode<ToolHeadAttrs>) {
    return m(
      '.tool-head',
      { class: title && 'tool-head-titled' },
      m(
        'button.tool-back',
        {
          type: 'button',
          'aria-label': t('back'),
          'data-test': 'tool-back',
          onclick: backOrOverview,
        },
        icon(arrowLeft),
      ),
      children,
      title && m('.tool-title.fs-5', title),
    )
  }
}
