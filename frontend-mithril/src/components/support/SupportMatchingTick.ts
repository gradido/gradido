// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { session } from '@/data/Session'
import { t } from '@/i18n'

export type SupportMatchingTickAttrs = {
  id: string
  checked: boolean
  /** a tick is on its way to the server: the box stays, and keeps the keyboard's focus */
  held?: boolean
  onchange: (checked: boolean) => void
}

/**
 * "The support may look at my matching": the tick at a support request, on the form and on the
 * member's own open requests. Only for a member who is on the map -- for anybody else there is
 * nothing to look at --, and wherever it is ticked, so that it can always be taken back.
 */
export class SupportMatchingTick implements m.ClassComponent<SupportMatchingTickAttrs> {
  view({ attrs: { id, checked, held, onchange } }: m.Vnode<SupportMatchingTickAttrs>) {
    const { gmsAllowed, userLocation } = session.member ?? {}
    if (!checked && !(CONFIG.MATCHING_ACTIVE && gmsAllowed && userLocation)) {
      return null
    }
    return m(
      '.form-check.my-3',
      m('input.form-check-input', {
        id,
        type: 'checkbox',
        checked,
        'aria-disabled': held ? 'true' : undefined,
        'data-test': 'support-matching',
        onclick: (event: MouseEvent) => {
          if (held) {
            event.preventDefault()
          }
        },
        onchange: (event: Event & { target: HTMLInputElement }) => onchange(event.target.checked),
      }),
      m(
        'label.form-check-label',
        { for: id },
        t('support.matching.label'),
        m('small.d-block.text-body-secondary', t('support.matching.hint')),
      ),
    )
  }
}
