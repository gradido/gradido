// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { aliasSchema, uuidv4Schema } from 'shared/browser'
import * as v from 'valibot'
import { AuthTriads } from '@/components/layout/auth/AuthTriads'
import { GradidoAddressCopy } from '@/components/member/GradidoAddressCopy'
import { t } from '@/i18n'
import classes from './PublicProfile.module.css'

export type PublicProfileAttrs = {
  identifier: string
}

/**
 * What a Gradido address (`/u/<name>`) opens for anybody: who shows Gradido, and the two ways
 * on -- sending to them, or opening an account. It asks the server nothing: whether there is
 * such a member is not told to somebody not signed in.
 */
export class PublicProfile implements m.ClassComponent<PublicProfileAttrs> {
  view({ attrs: { identifier } }: m.CVnode<PublicProfileAttrs>) {
    // The member learns who arrived through their address: only where it names them by a
    // user name, which the registration takes along.
    const isAlias = v.is(aliasSchema, identifier)
    return m(
      '.public-profile.text-center',
      m(AuthTriads),
      m(
        'h2.h4.mb-2',
        { 'data-test': 'public-profile-shows' },
        // an ID greets nobody by it
        v.is(uuidv4Schema, identifier)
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
            href: '/send',
            params: {
              communityIdentifier: CONFIG.COMMUNITY_NAME,
              userIdentifier: identifier,
            },
            'data-test': 'public-profile-send',
          },
          t('public-profile.send'),
        ),
        m(
          m.route.Link,
          {
            class: 'btn btn-gradido fs-7 profile-action',
            href: '/register',
            params: isAlias ? { referrer: identifier } : {},
            'data-test': 'public-profile-register',
          },
          t('public-profile.join'),
        ),
      ),
      m(
        '.mt-4',
        m('.small', t('public-profile.address')),
        m(GradidoAddressCopy, { alias: identifier }),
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
