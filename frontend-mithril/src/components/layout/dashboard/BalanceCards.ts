import CONFIG from '@frontend/config'
import m from 'mithril'
import { BusyButton } from '@/components/ui/BusyButton'
import { icon } from '@/components/ui/icon'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError } from '@/components/ui/Toasts'
import { formatGddForView, formatGdtForView } from '@/components/ui/viewHelper'
import { updateUserInfosSchema } from '@/data/Account.schema'
import { session } from '@/data/Session'
import { communityStatisticsSchema } from '@/data/Transaction.schema'
import { hideAmount } from '@/graphql/account'
import { request } from '@/graphql/client'
import { communityStatistics } from '@/graphql/transactions'
import { t } from '@/i18n'
import { balance, gdtBalance } from '@/store/Resource'
import eye from '~icons/bi/eye'
import eyeSlash from '~icons/bi/eye-slash'
import layers from '~icons/bi/layers'
import people from '~icons/bi/people'

type CardAttrs = {
  currency: 'GDD' | 'GDT'
  /** The account of the page open: full colour and the green edge; the other is dimmed. */
  showStatus: boolean
  badgeShow: boolean
}

/** One account, GDD or GDT, with the eye that hides its amount (on this device and the next). */
class AmountCard implements m.ClassComponent<CardAttrs> {
  async #toggle(field: 'hideAmountGDD' | 'hideAmountGDT', hidden: boolean) {
    const answer = await request(hideAmount, { [field]: hidden }, updateUserInfosSchema)
    if (!answer.success) {
      toastError(answer.error.message)
      return
    }
    const kept = session.state
    if (kept.member) {
      session.set({ ...kept, member: { ...kept.member, [field]: hidden } })
    }
  }

  #amount(currency: 'GDD' | 'GDT', hidden: boolean) {
    // GDT is none of the long-lived sign-in's business (backend LITE_RIGHTS): hidden as by the eye,
    // also an amount asked for in the hour and kept (SessionLogoutTimeout redraws at its end)
    const withheld = currency === 'GDT' && !session.isTokenValid()
    if (hidden || withheld) {
      return m('span.fw-bold.gradido-global-color-accent', t('asterisks'))
    }
    if (currency === 'GDD' && balance.value) {
      return m(
        'span.fw-bold.gradido-global-color-accent',
        formatGddForView(Number(balance.value.balance)),
      )
    }
    // a sum whose refresh failed is no current one: the placeholder says so and asks again
    if (currency === 'GDT' && gdtBalance.value && !gdtBalance.failed) {
      return gdtBalance.value.balanceGDT === null
        ? m('span.text-muted', t('gdt.not-reachable'))
        : m(
            'span.fw-bold.gradido-global-color-accent',
            formatGdtForView(gdtBalance.value.balanceGDT),
          )
    }
    return m(Placeholder, {
      type: PlaceholderType.Line,
      width: '8rem',
      resource: currency === 'GDD' ? balance : gdtBalance,
    })
  }

  view({ attrs: { currency, showStatus, badgeShow } }: m.CVnode<CardAttrs>) {
    const field = currency === 'GDD' ? 'hideAmountGDD' : 'hideAmountGDT'
    const hidden = session.state.member?.[field] === true
    const amount = currency === 'GDD' ? balance : gdtBalance

    return m(
      currency === 'GDD' ? '.gdd-amount.translucent-color-opacity' : '.gdt-amount.mt-3.mt-lg-0',
      m(
        '.text-center',
        badgeShow
          ? m(
              'span.badge.position-absolute.mt--2.px-3.zindex1',
              { class: showStatus ? 'bg-gradido-gradient' : 'bg-gradido-muted' },
              // the currency's name is the same in every language
              currency,
            )
          : undefined,
      ),
      m(
        '.wallet-amount.bg-white.app-box-shadow.gradido-border-radius.gradido-global-border-current.p-4',
        {
          class: showStatus ? 'gradido-global-border-color-accent' : 'border-light opacity-05',
          'aria-busy': String(!amount.value && !amount.error),
        },
        m('.row', m('.col.h4', currency === 'GDD' ? t('gddKonto') : t('gdt.gdtKonto'))),
        m(
          '.row',
          m(
            '.col-9',
            icon(layers, { class: 'me-3 gradido-global-border-color-accent d-none d-lg-inline' }),
            this.#amount(currency, hidden),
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
                'data-test':
                  currency === 'GDD' ? 'toggle-hide-amount-gdd' : 'toggle-hide-amount-gdt',
                // inside the card's link: the switch is not a way to the page
                onclick: (event: MouseEvent) => {
                  event.preventDefault()
                  event.stopPropagation()
                  return this.#toggle(field, !hidden)
                },
              },
              icon(hidden ? eyeSlash : eye, {
                class:
                  currency === 'GDD'
                    ? 'me-3 gradido-global-border-color-accent eye-icon'
                    : 'me-3 gradido-global-border-color-accent pointer hover-icon eye-icon',
              }),
            ),
          ),
        ),
      ),
    )
  }
}

/** The community and its number of members, on the overview: asked only where it is drawn. */
class CommunityMember implements m.ClassComponent {
  #members?: number

  async oninit() {
    const answer = await request(communityStatistics, {}, communityStatisticsSchema)
    if (answer.success) {
      this.#members = answer.value.communityStatistics.totalUsers
    }
  }

  view() {
    return m(
      '.community-member.mt-3.mt-lg-0.position-relative.flex-grow-1.d-flex.flex-column',
      m(
        '.text-center.bg-gradido-gradient',
        m(
          'span.badge.position-absolute.mt--2.ms--5.px-3.bg-gradido-gradient',
          t('community.community'),
        ),
      ),
      m(
        '.community-member-box.bg-white.app-box-shadow.gradido-border-radius.p-4.border.border-success.flex-grow-1.d-flex.align-items-center',
        m(
          '.row.flex-grow-1.align-items-center',
          m('.col', m('.h4.mb-0', { 'data-test': 'community-name' }, CONFIG.COMMUNITY_NAME)),
          m(
            '.col-auto.border-start.border-dark.text-nowrap',
            { title: t('community.members'), 'data-test': 'community-member-count' },
            icon(people),
            ` ${this.#members ?? '—'} `,
            m('span.visually-hidden', t('community.members')),
          ),
        ),
      ),
    )
  }
}

const card = (attrs: CardAttrs, to?: string) =>
  m('div', to ? m(m.route.Link, { href: to }, m(AmountCard, attrs)) : m(AmountCard, attrs))

/**
 * The accounts over the four pages where a member checks the balance: the account of the page
 * in full colour, the other dimmed and a link to its page. Nothing over any other page.
 */
export class BalanceCards implements m.ClassComponent<{ section: string }> {
  // the section the balance was last asked for: asked once per page opened, not per redraw --
  // the session's countdown redraws every second, and a failed answer is asked again at once
  #askedFor?: string

  #keepBalanceUpToDate({ attrs: { section } }: m.Vnode<{ section: string }>) {
    if (section === this.#askedFor) {
      return
    }
    this.#askedFor = section
    // no cards over the other pages: nothing to ask for
    if (!['overview', 'send', 'transactions', 'gdt'].includes(section)) {
      return
    }
    // Where a member checks the balance it is asked anew: a payment made elsewhere (a till,
    // another device) says nothing to this wallet. Elsewhere one of some minutes ago will do.
    balance.ensureLoaded(section === 'overview' || section === 'transactions' ? 0 : undefined)
    // the overview shows no GDT account: the GDT server is not asked there. Under the long-lived
    // sign-in the resource holds the question back until the hour's token is back.
    if (section !== 'overview') {
      gdtBalance.ensureLoaded(section === 'transactions' ? 0 : undefined)
    }
  }

  oninit(vnode: m.Vnode<{ section: string }>) {
    this.#keepBalanceUpToDate(vnode)
  }

  onupdate(vnode: m.VnodeDOM<{ section: string }>) {
    this.#keepBalanceUpToDate(vnode)
  }

  view({ attrs: { section } }: m.Vnode<{ section: string }>) {
    if (section === 'overview') {
      return m(
        '.row',
        m(
          '.col-lg-5.col-12',
          // the one account on the overview: as the open card, without a badge beside the tile
          card({ currency: 'GDD', showStatus: true, badgeShow: false }, '/transactions'),
        ),
        m('.col-lg-7.col-12', m('.h-100.d-flex.flex-column', m(CommunityMember))),
      )
    }
    const pair = {
      send: [
        card({ currency: 'GDD', showStatus: true, badgeShow: false }),
        card({ currency: 'GDT', showStatus: false, badgeShow: false }, '/gdt'),
      ],
      transactions: [
        card({ currency: 'GDD', showStatus: true, badgeShow: true }),
        card({ currency: 'GDT', showStatus: false, badgeShow: true }, '/gdt'),
      ],
      gdt: [
        card({ currency: 'GDD', showStatus: false, badgeShow: true }, '/transactions'),
        card({ currency: 'GDT', showStatus: true, badgeShow: true }),
      ],
    }[section]
    return pair
      ? m(
          '.row',
          pair.map((one) => m('.col-lg-6.col-12', one)),
        )
      : undefined
  }
}
