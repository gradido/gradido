// AI-GENERATED — not an architecture reference
import './Redeem.css'
import CONFIG from '@frontend/config'
import { memberAlias } from '@frontend/utils/gradidoAddress'
import m from 'mithril'
import { greetingPicture } from '@/browser/greetingPicture'
import { AuthTriads } from '@/components/layout/auth/AuthTriads'
import { GreetingSheet } from '@/components/redeem/GreetingSheet'
import { type AccountValues, RedeemAccount } from '@/components/redeem/RedeemAccount'
import { RedeemHaveAccount } from '@/components/redeem/RedeemHaveAccount'
import { BusyButton } from '@/components/ui/BusyButton'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { toastError, toastSuccess } from '@/components/ui/Toasts'
import { formatGddForView } from '@/components/ui/viewHelper'
import { authWay } from '@/data/AuthWayAttrs'
import { type RedeemState, redeemState, waitedDays } from '@/data/Redeem.logic'
import { balance, Resource } from '@/data/Resource'
import { session } from '@/data/Session'
import { createUser } from '@/graphql/account'
import { request } from '@/graphql/client'
import {
  disburseTransactionLink,
  queryTransactionLink,
  redeemTransactionLink,
} from '@/graphql/redeem'
import { d, locale, t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { backendMemberSchema, type MemberLink, type RedeemLink, redeemLinkSchema } from '@/schema'
import { booleanAnswer } from '@/schema/Answer'

export type RedeemAttrs = { code: string; codeCommunityUuid?: string }

// the same two for every question: other variables would make the page wait anew
type LinkCode = Pick<RedeemAttrs, 'code' | 'codeCommunityUuid'>

// the form an account is opened with is a step of the browser's history under the same address,
// so that the way back leads from it to the sheet; not kept over a reload
const ACCOUNT_FORM = 'redeemAccount'

/**
 * The page a link opens as. A member's link arrives as a thank-you on a sheet, whatever state it
 * is in: a guest opens an account for it right here, a member takes it with one tap. A
 * contribution link asks a guest in, and is booked for a member as the page opens.
 */
export class Redeem implements m.ClassComponent<RedeemAttrs> {
  readonly #link = new Resource(async ({ code, codeCommunityUuid }: LinkCode) => {
    const answer = await request(
      queryTransactionLink,
      { code, codeCommunityUuid: codeCommunityUuid ?? null },
      redeemLinkSchema,
    )
    if (!answer.success) {
      toastError(t('gdd_per_link.redeemlink-error'))
    }
    return answer
  })
  #picture: string | null = null
  #pictureFailed = false
  // gone elsewhere: what is still on its way changes nothing here
  #left = false
  // the new account could not be signed in to
  #almost = false
  // what succeeded of opening the account: no step twice (a second createUser mails the member
  // "somebody tried to register with your address")
  #accountOpenedFor?: string
  #signedInAs?: string

  oninit({ attrs }: m.Vnode<RedeemAttrs>) {
    if (history.state?.[ACCOUNT_FORM]) {
      history.replaceState({ ...history.state, [ACCOUNT_FORM]: false }, '')
    }
    this.#open(attrs)
  }

  onremove() {
    this.#left = true
    if (this.#picture?.startsWith('blob:')) {
      URL.revokeObjectURL(this.#picture)
    }
  }

  // the link, and what follows from it as the page opens
  async #open({ code, codeCommunityUuid }: RedeemAttrs) {
    const link = await this.#link.ensureLoaded({ code, codeCommunityUuid }, 0)
    if (link?.__typename === 'ContributionLink' && session.getMember()) {
      this.#bookContributionLink(link.amount, code)
    } else if (link && link.__typename !== 'ContributionLink' && link.greeting?.hasPicture) {
      this.#loadPicture(link, code)
    }
  }

  // a link of another community brought its photo along; this community serves only an open link's
  async #loadPicture(link: MemberLink, code: string) {
    if (link.__typename === 'ForeignTransactionLink') {
      this.#picture = link.picture ? `data:image/jpeg;base64,${link.picture}` : null
    } else if (['guest', 'member', 'own'].includes(this.#state(link))) {
      this.#pictureFailed = false
      const picture = await greetingPicture(code)
      if (this.#left) {
        picture && URL.revokeObjectURL(picture)
        return
      }
      // an open link's greeting has its photo: none is a failure
      this.#picture = picture
      this.#pictureFailed = picture === null
      m.redraw()
    }
  }

  #toOverview() {
    if (!this.#left) {
      m.route.set('/overview')
    }
  }

  async #bookContributionLink(amount: number, code: string) {
    const answer = await request(
      redeemTransactionLink,
      { code },
      booleanAnswer('redeemTransactionLink'),
    )
    if (answer.success) {
      toastSuccess(t('gdd_per_link.redeemed', { n: amount }))
      balance.askAnew()
    } else {
      toastError(answer.error.message)
    }
    this.#toOverview()
  }

  // a link of another community is paid out from there
  #book(link: MemberLink, code: string) {
    return link.__typename === 'ForeignTransactionLink'
      ? request(
          disburseTransactionLink,
          { senderCommunityUuid: link.senderCommunity.uuid, code },
          booleanAnswer('disburseTransactionLink'),
        )
      : request(redeemTransactionLink, { code }, booleanAnswer('redeemTransactionLink'))
  }

  // where the booking fails, the page says why and leads to the overview all the same
  async #accept(link: MemberLink, code: string) {
    const answer = await this.#book(link, code)
    if (answer.success) {
      balance.askAnew()
    } else {
      toastError(answer.error.message)
    }
    this.#toOverview()
  }

  /**
   * One tap, three steps: open the account, sign in as the login page does, book the thank-you --
   * and then the overview. Where the sign-in is refused (the address was taken, or the server
   * opened the account the way through the mail), one neutral view names no reason (E-017),
   * unless the link is no longer open. Signed in but not booked: the page shows what became of
   * the link.
   */
  async #openAccount(
    link: MemberLink,
    { code, codeCommunityUuid }: RedeemAttrs,
    { firstname, lastname, email, newPassword = '' }: AccountValues,
  ) {
    if (this.#accountOpenedFor !== email) {
      const opened = await request(
        createUser,
        {
          firstName: firstname,
          lastName: lastname,
          email,
          language: locale,
          redeemCode: code,
          // the link's community, where it is another one
          redeemCodeCommunityUuid: codeCommunityUuid ?? null,
          password: newPassword,
        },
        booleanAnswer('createUser'),
        { anonymous: true },
      )
      if (!opened.success) {
        toastError(`${t('error.unknown-error')} ${opened.error.message}`)
        return
      }
      this.#accountOpenedFor = email
    }
    if (this.#signedInAs !== email) {
      // shortcut: a network failure reads as a refusal here, and shows "almost" too
      const signedIn = await restRequest(
        (headers) => restClient.api.login.post({ email, password: newPassword }, { headers }),
        backendMemberSchema,
        { anonymous: true },
      )
      if (!signedIn.success) {
        await this.#link.ensureLoaded({ code, codeCommunityUuid }, 0)
        this.#almost = true
        return
      }
      await session.login(signedIn.value)
      this.#signedInAs = email
      // E-044: whoever came for a thank-you meets it first; the name and the first creation wait
      // for the next start. Only where the account is not confirmed yet, which one opened here
      // is. ⛔ After the sign-in: it opens every closed window again.
      if (!signedIn.value.emailChecked) {
        session.closeFirstLoginWindow('alias')
        session.closeFirstLoginWindow('firstCreation')
      }
    }
    const booked = await this.#book(link, code)
    if (!booked.success) {
      toastError(booked.error.message)
      await this.#link.ensureLoaded({ code, codeCommunityUuid }, 0)
      return
    }
    balance.askAnew()
    this.#toOverview()
  }

  #state(link: MemberLink): RedeemState {
    return redeemState(link, session.getMember()?.gradidoID, new Date())
  }

  view({ attrs }: m.Vnode<RedeemAttrs>) {
    const link = this.#link
    return m(
      '.redeem',
      m(AuthTriads),
      m(Placeholder<RedeemLink>, {
        type: PlaceholderType.Block,
        // asked again, the page opens as it would have: a contribution link is booked
        waitFor: {
          value: link.value,
          isLoading: () => link.isLoading(),
          hasErrors: () => link.hasErrors(),
          retry: () => this.#open(attrs),
        },
        content: (value) => this.#content(value, attrs),
      }),
    )
  }

  #content(link: RedeemLink, attrs: RedeemAttrs) {
    if (link.__typename === 'ContributionLink') {
      return session.getMember() ? undefined : this.#contributionLink(link.amount, link.memo, attrs)
    }
    const state = this.#state(link)
    const sender = String(memberAlias(link.senderUser.alias, link.senderUser.gradidoID))
    const closed = this.#closed(link, state, sender, attrs)
    if (closed) {
      return m('.redeem-thanks.text-center', closed)
    }
    if (state === 'guest' && history.state?.[ACCOUNT_FORM]) {
      return m(
        '.redeem-thanks.text-center',
        m(
          RedeemAccount,
          {
            link,
            picture: this.#picture,
            onsubmit: (values) => this.#openAccount(link, attrs, values),
          },
          this.#haveAccount(link, attrs),
        ),
      )
    }
    return m(
      '.redeem-thanks.text-center',
      m(
        'h2.h4.redeem-thanks-title',
        { 'data-test': 'redeem-thanks-title' },
        state === 'own'
          ? t('redeem-thanks.own-title')
          : link.greeting
            ? t('thank-you-greeting.received-title')
            : t('redeem-thanks.title'),
      ),
      m(GreetingSheet, {
        link,
        picture: this.#picture,
        onretry: this.#pictureFailed ? () => this.#loadPicture(link, attrs.code) : undefined,
      }),
      this.#whatToDo(link, state, attrs),
    )
  }

  // what this visitor can do with the open link, under the sheet
  #whatToDo(link: MemberLink, state: RedeemState, attrs: RedeemAttrs) {
    if (state === 'own') {
      return [
        m(
          'p.redeem-thanks-own-text',
          { 'data-test': 'redeem-thanks-own-text' },
          t('redeem-thanks.own-text'),
        ),
        m(
          m.route.Link,
          {
            href: '/transactions',
            class: 'redeem-thanks-link',
            'data-test': 'redeem-thanks-own-links',
          },
          t('redeem-thanks.own-links'),
        ),
      ]
    }
    if (state === 'member') {
      return m(
        '.redeem-thanks-actions',
        m(
          BusyButton,
          {
            class: 'btn-gradido redeem-thanks-accept',
            'data-test': 'redeem-thanks-accept',
            onclick: () => this.#accept(link, attrs.code),
          },
          t('redeem-thanks.accept'),
        ),
      )
    }
    // ⛔ no small print under the button (ZE-017, F4)
    return [
      m(
        '.redeem-thanks-actions',
        m(
          'button.btn.btn-gradido.redeem-thanks-accept',
          {
            type: 'button',
            'data-test': 'redeem-thanks-accept',
            onclick: () => m.route.set(m.route.get(), null, { state: { [ACCOUNT_FORM]: true } }),
          },
          t('redeem-thanks.accept'),
        ),
      ),
      this.#haveAccount(link, attrs),
      m(
        '.redeem-thanks-invite',
        m(
          'p.redeem-thanks-invite-text',
          { 'data-test': 'redeem-thanks-invite' },
          t('redeem-thanks.invite'),
        ),
        m(
          'a.redeem-thanks-link',
          { href: `https://gradido.net/${locale}`, target: '_blank', rel: 'noopener' },
          t('redeem-thanks.how'),
        ),
      ),
    ]
  }

  // the way in for somebody who has an account: under the thank-you and under the form. Where
  // a link of this community can be redeemed in another one, the account may be there
  #haveAccount(link: MemberLink, attrs: RedeemAttrs) {
    return m(RedeemHaveAccount, {
      redeem: attrs,
      asksWhere: CONFIG.CROSS_TX_REDEEM_LINK_ACTIVE && link.__typename === 'TransactionLink',
    })
  }

  // the link opened later, or the account that could not be signed in to: a sign, a title, a sentence
  #closed(link: MemberLink, state: RedeemState, sender: string, attrs: RedeemAttrs) {
    if (this.#almost && state === 'guest') {
      return this.#sign('almost', t('redeem-thanks.almost-title'), t('redeem-thanks.almost-text'), [
        m(
          'p.redeem-thanks-closed-text.redeem-thanks-almost-second',
          t('redeem-thanks.almost-have-account'),
        ),
        m(
          '.redeem-thanks-onward',
          m(
            m.route.Link,
            {
              ...authWay('/login', attrs),
              class: 'btn redeem-thanks-to-account',
              'data-test': 'redeem-thanks-almost-sign-in',
            },
            t('signin'),
          ),
        ),
      ])
    }
    if (state === 'accepted' && link.redeemedAt) {
      return this.#sign(
        'accepted',
        t('redeem-thanks.accepted-title'),
        t('redeem-thanks.accepted-text', { date: d(link.redeemedAt, 'long') }),
        m(
          '.redeem-thanks-onward',
          m(
            m.route.Link,
            {
              href: '/overview',
              class: 'btn redeem-thanks-to-account',
              'data-test': 'redeem-thanks-to-account',
            },
            t('redeem-thanks.to-account'),
          ),
        ),
      )
    }
    if (state === 'expired') {
      const days = waitedDays(link)
      return this.#sign(
        'expired',
        t('redeem-thanks.expired-title', { days }, days),
        t('redeem-thanks.expired-text', { name: sender }),
      )
    }
    if (state === 'deleted' && link.deletedAt) {
      return this.#sign(
        'deleted',
        t('redeem-thanks.deleted-title'),
        t('redeem-thanks.deleted-text', { name: sender, date: d(link.deletedAt, 'long') }),
      )
    }
    return undefined
  }

  #sign(
    name: 'almost' | 'accepted' | 'expired' | 'deleted',
    title: string,
    text: string,
    more?: m.Children,
  ) {
    const svg = { viewBox: '0 0 20 20', width: 26, height: 26, 'aria-hidden': 'true' }
    const stroked = {
      ...svg,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.6,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }
    const signs = {
      almost: m(`svg.redeem-thanks-sign.is-almost`, stroked, [
        m('rect', { x: 2.5, y: 4.5, width: 15, height: 11, rx: 2 }),
        m('path', { d: 'M3 6l7 5.2L17 6' }),
      ]),
      accepted: m(
        'svg.redeem-thanks-sign.is-accepted',
        svg,
        m('path', {
          fill: 'currentColor',
          d: 'M10 17C5.5 13.8 3 11.4 3 8.6C3 6.4 4.7 5 6.5 5C8 5 9.2 5.9 10 7.2C10.8 5.9 12 5 13.5 5C15.3 5 17 6.4 17 8.6C17 11.4 14.5 13.8 10 17Z',
        }),
      ),
      expired: m('svg.redeem-thanks-sign.is-expired', stroked, [
        m('circle', { cx: 10, cy: 10, r: 7.5 }),
        m('path', { d: 'M10 5.5V10l3 2' }),
      ]),
      deleted: m('svg.redeem-thanks-sign.is-deleted', stroked, [
        m('circle', { cx: 10, cy: 10, r: 7.5 }),
        m('path', { d: 'M6.5 10h7' }),
      ]),
    }
    return m(
      '.redeem-thanks-closed',
      { 'data-test': `redeem-thanks-${name}` },
      signs[name],
      m('h2.redeem-thanks-closed-title', { 'data-test': 'redeem-thanks-title' }, title),
      m('p.redeem-thanks-closed-text', { 'data-test': 'redeem-thanks-text' }, text),
      more,
    )
  }

  // a contribution link: who the community thanks with how much, and the two ways in
  #contributionLink(amount: number, memo: string, attrs: RedeemAttrs) {
    return m(
      '.redeem-logged-out',
      m(
        '.card.bg-muted.text-dark.border-info',
        m(
          '.card-body',
          m(
            'h1',
            `${CONFIG.COMMUNITY_NAME} ${t('contribution-link.thanksYouWith')} ${formatGddForView(amount)}`,
          ),
          m('b', memo),
        ),
      ),
      m(
        '.card',
        m(
          '.card-body',
          m('.mb-2', m('h2', t('gdd_per_link.redeem'))),
          m(
            '.row',
            m(
              '.col-sm-12.col-md-6',
              m('p', t('gdd_per_link.no-account')),
              m(
                m.route.Link,
                { ...authWay('/register', attrs), class: 'btn btn-primary' },
                t('gdd_per_link.to-register'),
              ),
            ),
            m(
              '.col-sm-12.col-md-6.mt-4.mt-lg-0',
              m('p', t('gdd_per_link.has-account')),
              m(
                m.route.Link,
                { ...authWay('/login', attrs), class: 'btn btn-gradido' },
                t('gdd_per_link.to-login'),
              ),
            ),
          ),
        ),
      ),
    )
  }
}
