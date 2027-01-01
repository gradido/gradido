import m from 'mithril'
import { t } from '@/i18n'
import { BusyButton } from './BusyButton'
import { Modal } from './Modal'

export type ConfirmModalAttrs = {
  title: string
  /** the words of the button that agrees */
  yes: string
  /** the words of the button that does not; "Cancel" where not set */
  no?: string
  /** the colour of the button that agrees; primary where not set */
  variant?: 'primary' | 'danger' | 'success'
  /** the step; the window stays, its button locked, until the promise it returns is settled */
  onyes: () => unknown
  onclose: () => void
}

// named whole: PurgeCSS keeps only the class names it finds in the sources
const BUTTON_CLASS = { primary: 'btn-primary', danger: 'btn-danger', success: 'btn-success' }

/**
 * The question before a step that cannot simply be taken back: its children in the middle of
 * the screen, a button that agrees and one that does not. Escape and a click beside it are a no.
 */
export class ConfirmModal implements m.ClassComponent<ConfirmModalAttrs> {
  view({ attrs, children }: m.Vnode<ConfirmModalAttrs>) {
    return m(
      Modal,
      {
        title: attrs.title,
        centered: true,
        alert: true,
        onclose: attrs.onclose,
        footer: [
          m(
            'button.btn.btn-md.btn-secondary',
            // a step that cannot be taken back: the focus starts at the button that does not
            { type: 'button', autofocus: true, onclick: attrs.onclose },
            attrs.no ?? t('form.cancel'),
          ),
          m(
            BusyButton,
            {
              class: `btn-md ${BUTTON_CLASS[attrs.variant ?? 'primary']}`,
              onclick: async () => {
                await attrs.onyes()
                attrs.onclose()
              },
            },
            attrs.yes,
          ),
        ],
      },
      children,
    )
  }
}
