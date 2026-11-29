// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import { firstCreation } from '@/store/firstCreation'
import { session } from '@/store/Session'
import { cardSettings, cards } from '@/store/thankYouCard'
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

const onOff = (on: unknown) => (on ? t('settings.menu.state.on') : t('settings.menu.state.off'))

// The thank-you card's word: none until both answers are there, or where one failed -- "Aus"
// beside a card that is on would be worse than an empty space.
function cardState() {
  if (!cardSettings.value || !cards.value || cardSettings.error || cards.error) {
    return undefined
  }
  if (!cardSettings.value.thankYouCardSettings) {
    return t('settings.menu.state.off')
  }
  const list = cards.value.thankYouCards
  return list.length > 0 && list.every((one) => one.blockedAt)
    ? t('settings.menu.state.blocked')
    : t('settings.menu.state.on')
}

/**
 * The sections of the settings, each with its state where it has one in a word. On the desk
 * beside the section shown; the settings page of a phone draws the same list (step 9).
 */
export class SettingsMenu implements m.ClassComponent {
  oninit() {
    cardSettings.ensureLoaded()
    cards.ensureLoaded()
    // the function tests are an admin's
    if (session.state.member?.role === 'ADMIN') {
      firstCreation.ensureLoaded()
    }
  }

  view() {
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
      member?.role === 'ADMIN' &&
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
      { class: classes['settings-menu'] },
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
export class SettingsSidebar implements m.ClassComponent<{ onlogout: () => void }> {
  view({ attrs }: m.Vnode<{ onlogout: () => void }>) {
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
            { 'data-test': 'logout-menu', onclick: attrs.onlogout },
            icon(logout, { class: 'svg-icon' }),
            m('span.ms-2', t('navigation.logout')),
          ),
        ),
      ),
    )
  }
}
