// AI-GENERATED — not an architecture reference

import CONFIG from '@frontend/config'
import m from 'mithril'
import { RoleNames } from 'shared/browser'
import { icon } from '@/components/ui/icon'
import { firstCreation, thankYouCard } from '@/data/Resource'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import logout from '~icons/humbleicons/logout'
import account from '~icons/mdi/account'
import accountGroup from '~icons/mdi/account-group'
import arrowLeft from '~icons/mdi/arrow-left'
import bell from '~icons/mdi/bell-outline'
import card from '~icons/mdi/card-account-details-outline'
import chevron from '~icons/mdi/chevron-right'
import creditCard from '~icons/mdi/credit-card-outline'
import eye from '~icons/mdi/eye-outline'
import flask from '~icons/mdi/flask-outline'
import palette from '~icons/mdi/palette-outline'
import classes from './SettingsMenu.module.css'

type Entry = { page: string; label: string; glyph: string; state?: string }

function onOff(on: unknown) {
  return on ? t('settings.menu.state.on') : t('settings.menu.state.off')
}

// The thank-you card's word: none until the answer is there, or where it failed -- "Aus"
// beside a card that is on would be worse than an empty space.
function cardState() {
  if (!thankYouCard.value || thankYouCard.error) {
    return undefined
  }
  const { thankYouCardSettings, thankYouCards: list } = thankYouCard.value
  if (!thankYouCardSettings) {
    return t('settings.menu.state.off')
  }
  return list.length > 0 && list.every((one) => one.blockedAt)
    ? t('settings.menu.state.blocked')
    : t('settings.menu.state.on')
}

export type SettingsMenuAttrs = {
  /** the list is the page: its rows run to the card's edge */
  isPage?: boolean
}

/**
 * The sections of the settings, each with its state where it has one in a word: on the desk
 * beside the section shown, on a phone the settings page itself (`SettingsList`).
 */
export class SettingsMenu implements m.ClassComponent<SettingsMenuAttrs> {
  oninit() {
    thankYouCard.ensureLoaded()
    // the function tests are an admin's
    if (session.state.member?.role === RoleNames.ADMIN) {
      firstCreation.ensureLoaded()
    }
  }

  view({ attrs: { isPage } }: m.CVnode<SettingsMenuAttrs>) {
    const member = session.state.member
    const path = m.route.get().split('?')[0]
    // the information mails and the transfers in the chat: one word only where both agree
    const mails = Boolean(member?.klickTipp?.newsletterState)
    const transfers = member?.transfersInChat !== false
    const entries: Entry[] = [
      { page: 'account', label: t('settings.menu.account'), glyph: account },
      { page: 'appearance', label: t('settings.menu.appearance'), glyph: palette },
      { page: 'gradido-card', label: t('settings.menu.gradido-card'), glyph: card },
      {
        page: 'thank-you-card',
        label: t('thank-you-card.name'),
        glyph: creditCard,
        state: cardState(),
      },
      {
        page: 'visibility',
        label: t('settings.menu.visibility'),
        glyph: eye,
        state: onOff(member?.avatarVisibleToMembers),
      },
      {
        page: 'notifications',
        label: t('settings.menu.notifications'),
        glyph: bell,
        state: mails === transfers ? onOff(mails) : undefined,
      },
    ]
    if (CONFIG.HUMHUB_ACTIVE) {
      entries.push({ page: 'communities', label: t('settings.community'), glyph: accountGroup })
    }
    if (
      member?.role === RoleNames.ADMIN &&
      firstCreation.value?.firstCreationStatus.functionTestsEnabled === true
    ) {
      entries.push({
        page: 'function-tests',
        label: t('settings.menu.function-tests'),
        glyph: flask,
      })
    }
    return m(
      '.settings-menu',
      { class: [classes['settings-menu'], isPage ? 'is-page' : ''].join(' ') },
      entries.map(({ page, label, glyph, state }, index) => {
        const href = `/settings/${page}`
        // `/settings` shows the first section
        const current = href === path || (index === 0 && path === '/settings')
        return m(
          m.route.Link,
          {
            key: href,
            href,
            class: [
              href === path ? 'active router-link-exact-active' : '',
              'settings-menu-row',
              current ? 'is-current' : '',
            ].join(' '),
            'aria-current': href === path ? 'page' : undefined,
            'data-test': `settings-menu-${page}`,
          },
          icon(glyph, { class: 'settings-menu-icon flex-shrink-0 opacity-75' }),
          m(
            'span.settings-menu-text',
            m('span.settings-menu-label', label),
            state
              ? m('span.settings-menu-state', { 'data-test': `settings-state-${page}` }, state)
              : undefined,
          ),
          icon(chevron, { class: 'settings-menu-chevron' }),
        )
      }),
    )
  }
}

/**
 * The settings menu in the main menu's place, on the desk: with the way back to the account,
 * and the sign-out, which would else be out of reach until one goes back.
 */
export class SettingsSidebar implements m.ClassComponent {
  view() {
    return m(
      '#component-sidebar',
      { class: classes.settingsSidebar },
      m(
        '#side-menu.gradido-border-radius.pt-2.bg-white.app-box-shadow',
        m(
          '.mb-3.mt-3',
          m(
            m.route.Link,
            { href: '/overview', class: 'settings-back', 'data-test': 'settings-back-to-account' },
            icon(arrowLeft, { class: 'svg-icon' }),
            m('span.ms-2', t('navigation.back-to-account')),
          ),
          m('hr.m-3'),
          m(SettingsMenu),
          m('hr.m-3'),
          m(
            'button.settings-logout[type=button]',
            { 'data-test': 'logout-menu', onclick: () => session.logout() },
            icon(logout, { class: 'svg-icon' }),
            m('span.ms-2', t('navigation.logout')),
          ),
        ),
      ),
    )
  }
}
