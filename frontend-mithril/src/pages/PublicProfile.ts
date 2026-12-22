import CONFIG from '@frontend/config'
import m from 'mithril'
import { aliasSchema, uuidv4StringSchema } from 'shared/browser'
import * as v from 'valibot'
import { AuthTriads } from '@/components/layout/auth/AuthTriads'
import { GradidoAddressCopy } from '@/components/member/GradidoAddressCopy'
import { t } from '@/i18n'
import classes from './PublicProfile.module.css'

export type PublicProfileAttrs = {
  identifier: string
  guarantor?: string // guarantor code, exist in QR-Code assisted registration
}

/**
 * What a Gradido address (`/u/<name>`) opens for anybody: who shows Gradido, and the two ways
 * on -- sending to them, or opening an account. It asks the server nothing: whether there is
 * such a member is not told to somebody not signed in.
 */
export class PublicProfile implements m.ClassComponent<PublicProfileAttrs> {
  // both where both are there: the member's card carries its name and the guarantor code
  #getRegisterParams({ identifier, guarantor }: PublicProfileAttrs, isAlias: boolean) {
    return {
      ...(isAlias ? { referrer: identifier } : {}),
      ...(guarantor ? { guarantor } : {}),
    }
  }

  view({ attrs }: m.CVnode<PublicProfileAttrs>) {
    // The member learns who arrived through their address: only where it names them by a
    // user name, which the registration takes along.
    const { identifier } = attrs
    const isAlias = v.is(aliasSchema, identifier)

    return m(
      '.public-profile.text-center',
      m(AuthTriads),
      m(
        'h2.h4.mb-2',
        { 'data-test': 'public-profile-shows' },
        // an ID greets nobody by it
        v.is(uuidv4StringSchema, identifier)
          ? t('public-profile.showsSomebody')
          : t('public-profile.shows', { name: identifier }),
      ),
      m('p.small.mb-4', { 'data-test': 'public-profile-lead' }, t('public-profile.lead')),
      // Two buttons of one size, neither ranked: the page cannot know whether a member or a
      // guest is looking at it.
      m(
        '.profile-actions',
        { class: classes['profile-actions'] },
        m(
          m.route.Link,
          {
            class: 'btn btn-gradido fs-7 profile-action',
            href: `/send/${encodeURIComponent(CONFIG.COMMUNITY_NAME)}/${encodeURIComponent(identifier)}`,
            'data-test': 'public-profile-send',
          },
          t('public-profile.send'),
        ),
        m(
          m.route.Link,
          {
            class: 'btn btn-gradido fs-7 profile-action',
            href: '/register',
            params: this.#getRegisterParams(attrs, isAlias),
            'data-test': 'public-profile-register',
          },
          t('public-profile.join'),
        ),
      ),
      m(
        '.mt-4',
        m('.small', t('public-profile.address')),
        // the page behind the address: a link would lead here again, so it only copies
        m(GradidoAddressCopy, { alias: identifier, linked: false }),
      ),
      m(
        'p.small.mt-4.mb-0',
        { 'data-test': 'public-profile-duration' },
        t('public-profile.duration', { communityName: CONFIG.COMMUNITY_NAME }),
      ),
      isAlias
        ? m(
            'p.small.mt-2.mb-0',
            { 'data-test': 'public-profile-echo-hint' },
            t('public-profile.echoHint', { name: identifier }),
          )
        : undefined,
    )
  }
}
