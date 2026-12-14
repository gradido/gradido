import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { toastError } from '@/components/ui/Toasts'
import { RESOURCE_VOLATILE_AGE_MS } from '@/data/const'
import { Resource } from '@/data/Resource'
import { session } from '@/data/Session'
import { updateUserInfos } from '@/graphql/account'
import { request } from '@/graphql/client'
import { t } from '@/i18n'
import { booleanAnswer } from '@/schema/Answer'
import eye from '~icons/bi/eye'
import eyeSlash from '~icons/bi/eye-slash'
import layers from '~icons/bi/layers'

export type BalanceCardAttrs<T> = {
  currency: 'GDD' | 'GDT'
  /** The account of the page open: full colour and the green edge; the other is dimmed. */
  active: boolean
  badgeShow: boolean
  resource: Resource<T>
  /**
   * The page of the account, where the card leads there. Inside the card: the same card on a
   * page where it leads nowhere stays the same, and does not ask for its balance anew.
   */
  href?: string
}

const iconBaseClass = 'me-3 gradido-global-border-color-accent eye-icon'
const balanceCardVariants = {
  GDD: {
    hideField: 'hideAmountGDD',
    iconClass: iconBaseClass,
    title: () => t('gddKonto'),
    toggleTestClass: 'toggle-hide-amount-gdd',
    wrapperClass: '.gdd-amount.translucent-color-opacity',
  },
  GDT: {
    hideField: 'hideAmountGDT',
    title: () => t('gdt.gdtKonto'),
    iconClass: `${iconBaseClass} pointer hover-icon`,
    toggleTestClass: 'toggle-hide-amount-gdt',
    wrapperClass: '.gdt-amount.mt-3.mt-lg-0',
  },
} as const

/** One account, GDD or GDT, with the eye that hides its amount (on this device and the next). */
export class BalanceCard<T> implements m.ClassComponent<BalanceCardAttrs<T>> {
  oninit({ attrs: { resource } }: m.CVnode<BalanceCardAttrs<T>>) {
    resource.ensureLoaded(0)
  }
  onupdate({ attrs: { resource } }: m.CVnode<BalanceCardAttrs<T>>) {
    resource.ensureLoaded(RESOURCE_VOLATILE_AGE_MS)
  }

  async #updateHideFieldState(hideField: 'hideAmountGDD' | 'hideAmountGDT', hidden: boolean) {
    // write into local storage, update view that the value is hidden at once and then send request to server
    session.updateMember({ [hideField]: hidden })
    m.redraw()

    const answer = await request(
      updateUserInfos,
      { [hideField]: hidden },
      booleanAnswer('updateUserInfos'),
    )
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
  }

  #viewBadge(attrs: BalanceCardAttrs<T>) {
    if (attrs.badgeShow) {
      return m(
        'span.badge.position-absolute.mt--2.px-3.zindex1',
        { class: attrs.active ? 'bg-gradido-gradient' : 'bg-gradido-muted' },
        // the currency's name is the same in every language
        attrs.currency,
      )
    }
  }

  view({ attrs, children }: m.CVnode<BalanceCardAttrs<T>>) {
    const { currency, active, resource, href } = attrs
    const variant = balanceCardVariants[currency]
    const hidden = session.state.member?.[variant.hideField] === true

    const card = [
      m('.text-center', this.#viewBadge(attrs)),
      m(
        '.wallet-amount.bg-white.app-box-shadow.gradido-border-radius.gradido-global-border-current.p-4',
        {
          class: active ? 'gradido-global-border-color-accent' : 'border-light opacity-05',
          'aria-busy': String(!resource.value && !resource.error),
        },
        m('.row', m('.col.h4', variant.title())),
        m(
          '.row',
          m(
            '.col-9',
            icon(layers, { class: 'me-3 gradido-global-border-color-accent d-none d-lg-inline' }),
            children,
          ),
          m(
            '.col-3.border-start.border-dark',
            // one switch at a time: a second answer, overtaking the first, would leave the
            // session with the value clicked before
            m(
              BusyButton,
              {
                // the eye alone, without what `.btn` gives a button of words
                baseClass: 'transparent-button',
                'aria-label': t('settings.hide-amount', {
                  currency,
                }),
                'aria-pressed': String(hidden),
                'data-test': variant.toggleTestClass,
                // inside the card's link: the switch is not a way to the page
                onclick: (event: MouseEvent) => {
                  event.preventDefault()
                  event.stopPropagation()
                  return this.#updateHideFieldState(variant.hideField, !hidden)
                },
              },
              icon(hidden ? eyeSlash : eye, { class: variant.iconClass }),
            ),
          ),
        ),
      ),
    ]
    return m(variant.wrapperClass, href ? m(m.route.Link, { href }, card) : card)
  }
}
