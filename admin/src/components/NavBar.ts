// AI-GENERATED — not an architecture reference
import coinImage from '@/../public/img/gdd-coin.png'
import '@/components/NavBar.scss'
import m, { type Children, type ClassComponent } from 'mithril'
import { Dropdown } from '@/components/bootstrap/Dropdown'
import { icon } from '@/components/icon'
import { MemberAvatar } from '@/components/MemberAvatar'
import { CONFIG } from '@/config'
import { NAV_AVATAR_SIZE, SIGN_OUT_WAIT_MS } from '@/constants'
import { mayChooseGroups, supportIsTheirs } from '@/data/Moderator.logic'
import { markFigure } from '@/data/WalletNews.logic'
import { graphqlRequest } from '@/graphql/client'
import { logout as logoutMutation } from '@/graphql/logout'
import { t } from '@/i18n'
import { adminStore, logout } from '@/store/admin.store'
import {
  appBadgeCount,
  startWalletNews,
  stopWalletNews,
  walletNewsCount,
} from '@/store/walletNews.store'
import { type ThemeMode, themeMode, writeThemeMode } from '@/theme'
import { showAppBadge } from '@/utils/appBadge'
import { handOverAddress, readAuthToken, sharesOrigin, tokenBelongsTo } from '@/utils/authToken'
import { avatarLettering } from '@/utils/avatarLettering'
import { forgetLiteToken, readLiteToken } from '@/utils/liteToken'
import { redirectTo } from '@/utils/redirect'
import externalIcon from '~icons/bi/box-arrow-up-right'

const HELP_URL = 'https://gradido.net/coin/moderators-tutorial/'

// How far below its button a menu opens: down to the lower edge of the bar, so the menu hangs
// from the bar instead of lying across it. The entries are 40 high and the face 44, the bar 60.
const MENU_OFFSET = 10
const ACCOUNT_MENU_OFFSET = 8

// `after` stands behind the label: the count of a page
type Entry = { label: string; to?: string; href?: string; title?: string; after?: Children }

const ROLE_NAMES: Record<string, string> = {
  ADMIN: 'userRole.selectRoles.admin',
  MODERATOR: 'userRole.selectRoles.moderator',
  MODERATOR_AI: 'userRole.selectRoles.moderatorAi',
}

const THEMES: { mode: ThemeMode; key: string }[] = [
  { mode: 'system', key: 'navbar.theme.system' },
  { mode: 'light', key: 'navbar.theme.light' },
  { mode: 'dark', key: 'navbar.theme.dark' },
]

// the path of the page open, without its query
const currentPath = () => m.route.get().split('?')[0]

/**
 * A link to a page of the admin, or to a site outside of it (in a new tab, marked so): `link` is
 * the element the bar draws it as, `nav-link` in the bar, `dropdown-item` in a menu.
 */
const entryLink = (link: string, { label, to, href, title, after }: Entry, extra: object = {}) => {
  const active = to === currentPath() ? 'active' : ''
  const content = [
    label,
    ' ',
    href ? icon(externalIcon, { class: 'navbar-external', 'aria-hidden': 'true' }) : after,
  ]
  return to
    ? m(m.route.Link, { href: to, class: `${link} ${active}`, title, ...extra }, content)
    : m('a', { href, class: link, target: '_blank', rel: 'noopener', title, ...extra }, content)
}

const navItem = (entry: Entry, itemClass = '') =>
  m('li.nav-item', { class: itemClass }, entryLink('nav-link', entry))

/** The bar above every page: where the moderator can go, and who they are. */
export class NavBar implements ClassComponent {
  // below the breakpoint the entries are a list that covers the page
  private menuOpen = false

  // what waits for the moderator, asked while the bar stands (walletNews.store)
  oncreate() {
    startWalletNews()
  }

  // In the app's window the icon carries what the bar shows, added up (utils/appBadge): also
  // right after a click of the moderator's that changed a number, not only with the next question.
  onupdate() {
    showAppBadge(appBadgeCount())
  }

  onremove() {
    stopWalletNews()
  }

  /**
   * Tells the server first, while a token says whose session it is: the device's long-lived
   * sign-in ("Angemeldet bleiben") ends with it, and asks for it, as it lasts beyond the session
   * (LOGOUT is one of its rights). In the background: an answer that a session is over leads
   * nowhere else. A server that does not answer keeps nobody signed in here: after
   * `SIGN_OUT_WAIT_MS` the sign-out goes on. Then the long-lived sign-in goes before `auth-token`:
   * a wallet window reloads where the token goes, and would sign in again with it.
   */
  private async signOut() {
    const moderatorId = adminStore.moderator?.gradidoID
    const liteToken = readLiteToken(moderatorId)
    await Promise.race([
      graphqlRequest(
        logoutMutation,
        { liteToken },
        { background: true, token: liteToken ?? adminStore.token },
      ),
      new Promise((resolve) => setTimeout(resolve, SIGN_OUT_WAIT_MS)),
    ])
    // somebody else signed in meanwhile, in another window: their sign-in stays, and this window
    // reloads for it (followAuthToken)
    const kept = readAuthToken()?.token
    if (!kept || tokenBelongsTo(kept, moderatorId)) {
      if (liteToken) {
        forgetLiteToken()
      }
      logout()
    }
    redirectTo(CONFIG.WALLET_LOGIN_URL)
  }

  private toWallet() {
    redirectTo(handOverAddress(CONFIG.WALLET_AUTH_URL, adminStore.token))
    // On another origin (development) the token went along in the address, and this admin signs
    // out as it always did; on one origin both apps hold the one token, which has to stay.
    if (!sharesOrigin(CONFIG.WALLET_AUTH_URL)) {
      logout()
    }
  }

  private accountMenu() {
    const moderator = adminStore.moderator
    const { letters, colorSeed, colorIndex } = avatarLettering(moderator)
    const name =
      [moderator?.firstName, moderator?.lastName].filter(Boolean).join(' ') ||
      moderator?.alias ||
      ''
    const role = moderator?.role && ROLE_NAMES[moderator.role]
    // What waits in the moderator's own wallet (Bernd, 16.11.2026): the wallet's mark on the
    // corner of the face, and again behind "Mein Konto", which leads there. The figure is for the
    // eye; a screen reader hears the sentence, after the name and after the entry.
    const news = walletNewsCount()
    const newsSentence = news > 0 ? t('navbar.walletNews', { n: news }, news) : ''
    const newsMark = (where: string) =>
      m('span.navbar-news-mark', { 'aria-hidden': 'true', 'data-test': where }, markFigure(news))
    const menuItem = (attrs: object, label: string) =>
      m(
        'li',
        { role: 'presentation' },
        m('button.dropdown-item', { type: 'button', ...attrs }, label),
      )
    const divider = m(
      'li',
      { role: 'presentation' },
      m('hr.dropdown-divider', { role: 'separator' }),
    )

    // Outside the collapse, so that the moderator's own menu stays in the bar on a phone.
    return m(
      'ul.navbar-nav.navbar-account',
      m(
        'li.nav-item.dropdown',
        { 'data-test': 'navbar-account' },
        m(
          Dropdown,
          {
            label: news > 0 ? `${name}, ${newsSentence}` : name,
            end: true,
            offset: ACCOUNT_MENU_OFFSET,
            toggle: m('span.navbar-face', [
              m(MemberAvatar, {
                size: NAV_AVATAR_SIZE,
                initials: letters,
                colorSeed,
                colorIndex,
                src: moderator?.avatar ? `data:image/jpeg;base64,${moderator.avatar}` : '',
              }),
              news > 0 ? newsMark('navbar-face-news') : null,
            ]),
          },
          [
            m('li.navbar-account-head', { role: 'presentation' }, [
              m('.navbar-account-name', name),
              m('.navbar-account-role', role ? t(role) : ''),
            ]),
            divider,
            m('li', { role: 'presentation' }, m('h6.dropdown-header', t('navbar.appearance'))),
            THEMES.map(({ mode, key }) =>
              menuItem(
                {
                  class: themeMode() === mode ? 'active' : '',
                  role: 'menuitemradio',
                  'aria-checked': String(themeMode() === mode),
                  'data-test': `navbar-theme-${mode}`,
                  onclick: () => writeThemeMode(mode),
                },
                t(key),
              ),
            ),
            divider,
            // "Meine Gruppen" (MG1), the moderator's own settings: only where they choose
            mayChooseGroups(moderator)
              ? m(
                  'li',
                  { role: 'presentation' },
                  m(
                    m.route.Link,
                    {
                      href: '/my-groups',
                      class: `dropdown-item ${currentPath() === '/my-groups' ? 'active' : ''}`,
                      role: 'menuitem',
                      'data-test': 'navbar-my-groups',
                    },
                    t('navbar.myGroups'),
                  ),
                )
              : null,
            m(
              'li',
              { role: 'presentation' },
              m(
                'button.dropdown-item',
                {
                  type: 'button',
                  role: 'menuitem',
                  'data-test': 'navbar-wallet',
                  onclick: () => this.toWallet(),
                },
                [
                  t('navbar.my-account'),
                  news > 0
                    ? [
                        newsMark('navbar-wallet-news'),
                        m('span.visually-hidden', `, ${newsSentence}`),
                      ]
                    : null,
                ],
              ),
            ),
            menuItem(
              { role: 'menuitem', 'data-test': 'navbar-logout', onclick: () => this.signOut() },
              t('navbar.logout'),
            ),
          ],
        ),
      ),
    )
  }

  view() {
    // Entries that create or change what only an administrator may touch. The menu only keeps
    // them out of sight: the route guard and the backend's rights are the boundary.
    const isAdmin = adminStore.moderator?.role === 'ADMIN'
    const openCreations = adminStore.openCreations
    const openSupportTickets = adminStore.openSupportTickets
    // The second level. Both shapes of the bar are drawn from this one list, so that a page
    // cannot be in the wide menu and missing from the narrow one.
    const groups = [
      {
        name: 'information',
        label: t('navbar.information'),
        entries: [
          ...(isAdmin ? [{ to: '/federation', label: t('navbar.instances') }] : []),
          { to: '/statistic', label: t('navbar.statistic') },
          { href: HELP_URL, label: t('help.help') },
        ],
      },
      ...(isAdmin
        ? [
            {
              name: 'settings',
              label: t('navbar.settings'),
              entries: [
                { to: '/contribution-links', label: t('navbar.automaticContributions') },
                {
                  to: '/projectBranding',
                  label: t('navbar.projectBranding'),
                  title: t('navbar.projectBrandingTooltip'),
                },
                { to: '/creation-groups', label: t('navbar.creationGroups') },
                { to: '/creaSettings', label: t('navbar.crea') },
                { to: '/chat', label: t('navbar.chat') },
                // whether members may file new requests (K5), moved here from the support page
                { to: '/support-settings', label: t('navbar.support') },
              ],
            },
          ]
        : []),
    ]

    return m(
      '.component-nabvar.wrapper-nav',
      m(
        'nav.navbar.bg-light-dark.navbar-expand-lg',
        { 'data-bs-theme': 'dark' },
        m('.container-fluid', [
          // Coin and community name are one link home: the name says where the moderator is.
          m(
            m.route.Link,
            { href: '/', class: 'navbar-brand navbar-home', 'data-test': 'navbar-home' },
            [
              m('img.navbar-coin', { src: coinImage, alt: '' }),
              m('span.navbar-community', CONFIG.COMMUNITY_NAME),
            ],
          ),
          m(
            'button.navbar-toggler',
            {
              type: 'button',
              'aria-label': t('navbar.menu'),
              'aria-controls': 'nav-collapse',
              'aria-expanded': String(this.menuOpen),
              'data-test': 'navbar-menu-opener',
              onclick: () => {
                this.menuOpen = !this.menuOpen
              },
            },
            m('span.navbar-toggler-icon'),
          ),
          m(
            '#nav-collapse.collapse.navbar-collapse',
            { class: this.menuOpen ? 'show' : '' },
            m(
              'ul.navbar-nav',
              {
                // A choice closes the list, also that of the page already open.
                onclick: (event: MouseEvent) => {
                  if ((event.target as Element).closest('a')) {
                    this.menuOpen = false
                  }
                },
              },
              [
                navItem({ to: '/user', label: t('navbar.user_search') }),
                navItem(
                  {
                    to: '/creation-confirm',
                    label: t('creation'),
                    after: openCreations > 0 ? m('span.badge.text-bg-danger', openCreations) : null,
                  },
                  'bg-color-creation',
                ),
                // the requests of the moderator's groups (Support-Anfragen), with the count of the
                // open tab as for the creation -- for an administrator, or with the tick (K6)
                supportIsTheirs(adminStore.moderator)
                  ? navItem({
                      to: '/support',
                      label: t('navbar.support'),
                      after:
                        openSupportTickets > 0
                          ? m('span.badge.text-bg-danger', openSupportTickets)
                          : null,
                    })
                  : null,
                // A moderator sees one of the settings pages, and may only look there: it stands
                // in the bar itself rather than alone in a menu.
                isAdmin
                  ? null
                  : navItem({
                      to: '/contribution-links',
                      label: t('navbar.automaticContributions'),
                    }),
                groups.map((group) => [
                  // wide: one menu per group
                  m(
                    'li.nav-item.dropdown.d-none.d-lg-block',
                    { 'data-test': `navbar-group-${group.name}` },
                    m(
                      Dropdown,
                      {
                        toggle: group.label,
                        toggleClass: group.entries.some(({ to }) => to === currentPath())
                          ? 'btn-link nav-link active'
                          : 'btn-link nav-link',
                        offset: MENU_OFFSET,
                      },
                      group.entries.map((entry) =>
                        m(
                          'li',
                          { role: 'presentation' },
                          entryLink('dropdown-item', entry, { role: 'menuitem' }),
                        ),
                      ),
                    ),
                  ),
                  // narrow: the open list is the menu already, a group is a heading above its pages
                  m('li.navbar-group-heading.d-lg-none', group.label),
                  group.entries.map((entry) => navItem(entry, 'navbar-group-entry d-lg-none')),
                ]),
              ],
            ),
          ),
          this.accountMenu(),
        ]),
      ),
    )
  }
}
