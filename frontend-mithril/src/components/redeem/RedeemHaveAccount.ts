// AI-GENERATED — not an architecture reference
import './RedeemHaveAccount.css'
import m from 'mithril'
import { CommunitySwitch } from '@/components/send/CommunitySwitch'
import { icon } from '@/components/ui/icon'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { authWay } from '@/data/AuthWayAttrs'
import { redeemAddressIn } from '@/data/Redeem.logic'
import { communities } from '@/data/Resource'
import { t } from '@/i18n'
import type { RedeemAttrs } from '@/pages/Redeem'
import type { Community } from '@/schema'
import caretDown from '~icons/bi/caret-down-fill'

export type RedeemHaveAccountAttrs = {
  redeem: RedeemAttrs
  /** a link that can be redeemed in another community as well: where the account is, is asked */
  asksWhere: boolean
}

/**
 * The way in for somebody who has an account. Where the account may be in another community,
 * the line opens the question where, with this community chosen: there the sign-in, elsewhere
 * that community's redeem page.
 */
export class RedeemHaveAccount implements m.ClassComponent<RedeemHaveAccountAttrs> {
  #open = false
  #chosen?: Community

  view({ attrs: { redeem, asksWhere } }: m.Vnode<RedeemHaveAccountAttrs>) {
    const signIn = authWay('/login', redeem)
    if (!asksWhere) {
      return m(
        '.redeem-thanks-have-account',
        m(
          m.route.Link,
          { ...signIn, class: 'redeem-thanks-link', 'data-test': 'redeem-thanks-have-account' },
          t('redeem-thanks.have-account'),
        ),
      )
    }
    return m(
      '.redeem-thanks-have-account',
      m(
        'button.redeem-thanks-link.redeem-thanks-toggle',
        {
          type: 'button',
          'aria-expanded': String(this.#open),
          'aria-controls': 'redeem-thanks-account',
          'data-test': 'redeem-thanks-have-account',
          onclick: () => {
            this.#open = !this.#open
            communities.ensureLoaded()
          },
        },
        t('redeem-thanks.have-account'),
        icon(caretDown, {
          class: `redeem-thanks-caret${this.#open ? ' is-open' : ''}`,
          width: '12',
          height: '12',
        }),
      ),
      this.#open &&
        m(
          '#redeem-thanks-account.redeem-thanks-account',
          { 'data-test': 'redeem-thanks-account' },
          m(
            'p.redeem-thanks-account-title',
            { 'data-test': 'redeem-thanks-where-account' },
            t('redeem-thanks.where-account'),
          ),
          m(Placeholder<Community[]>, {
            type: PlaceholderType.Block,
            height: '90px',
            waitFor: communities,
            content: (list) => this.#where(list, redeem, signIn),
          }),
        ),
    )
  }

  #where(list: Community[], redeem: RedeemAttrs, signIn: ReturnType<typeof authWay>) {
    const home = list.find(({ foreign }) => !foreign)
    const chosen = this.#chosen ?? home ?? list[0]
    return [
      chosen &&
        m(CommunitySwitch, {
          communities: list,
          chosen,
          onchoose: (community) => {
            this.#chosen = community
          },
        }),
      chosen?.foreign
        ? m(
            'a.btn.btn-gradido.fs-7.redeem-thanks-account-go',
            {
              href: redeemAddressIn(chosen, redeem.code, home?.uuid ?? ''),
              'data-test': 'redeem-thanks-forward',
            },
            t('gdd_per_link.to-switch'),
          )
        : m(
            m.route.Link,
            {
              ...signIn,
              class: 'btn btn-gradido fs-7 redeem-thanks-account-go',
              'data-test': 'redeem-thanks-sign-in',
            },
            t('signin'),
          ),
      list.length > 1 &&
        m(
          'p.redeem-thanks-account-hint.small',
          { 'data-test': 'redeem-thanks-other-community' },
          t('redeem-thanks.other-community'),
        ),
    ]
  }
}
