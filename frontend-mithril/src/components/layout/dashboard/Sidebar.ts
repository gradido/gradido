// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import m from 'mithril'
import { toAdmin } from '@/browser/admin'
import { BASE_PATH } from '@/browser/basePath'
import { icon } from '@/components/ui/icon'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import send from '~icons/bi/send'
import shield from '~icons/bi/shield-check'
import home from '~icons/fa/home'
import logout from '~icons/humbleicons/logout'
import layers from '~icons/ion/layers-sharp'
import chat from '~icons/mdi/chat-outline'
import help from '~icons/mdi/help-circle'
import people from '~icons/mdi/people-group'
import cog from '~icons/mdi/settings'
import handshake from '~icons/tabler/heart-handshake'
import classes from './Sidebar.module.css'

export type SidebarAttrs = {
  class?: string
  /** Where the navbar is gone (the map), the menu carries the logo. */
  showLogo?: boolean
}

/** The wallet's menu: on the desk beside the page, on a phone in the drawer (MobileSidebar). */
export class Sidebar implements m.ClassComponent<SidebarAttrs> {
  /** What an entry shows: its symbol and its word. */
  #plain(glyph: string, label: string) {
    return m(
      '.sidebar-menu-item-wrapper',
      icon(glyph, { class: 'svg-icon' }),
      m('span.ms-2', label),
    )
  }

  /**
   * An entry that carries a mark on the corner of its symbol: what the chat's beat counts
   * (unread, questions back, what waits for the moderation). The marks come with the beat
   * (todo.md, step 15); the row keeps symbol and word together already.
   */
  #marked(glyph: string, label: string, test: string) {
    return m(
      // ⛔ A row, not a line of text: in a line a word too long for the card dropped whole under
      // its symbol ("Contacten en chat", until 04.10.2026). The row keeps the mark's corner and
      // the word together; the mark hangs on the symbol and takes no room in it.
      '.sidebar-menu-item-wrapper.chat-menu-item.d-flex.align-items-center',
      m(
        'span.chat-menu-icon.position-relative.d-inline-flex',
        icon(glyph, { class: 'svg-icon', 'data-test': test }),
      ),
      m('span.ms-2.chat-menu-label.text-nowrap', label),
    )
  }

  /** An entry of the menu: lit where its page or one under it is open. */
  #entry(href: string, lit: boolean, shown: m.Children, more: m.Attributes = {}) {
    return m(
      'li.nav-item.mb-3',
      more,
      m(
        m.route.Link,
        { href, class: lit ? 'active-route router-link-exact-active nav-link' : 'nav-link' },
        shown,
      ),
    )
  }

  view({ attrs }: m.Vnode<SidebarAttrs>) {
    const path = m.route.get().split('?')[0]
    const { member } = session.state
    return m(
      '#component-sidebar',
      { class: [classes.sidebar, attrs.class].join(' ') },
      m(
        '#side-menu.gradido-border-radius.pt-2.bg-white',
        // shadowed beside the page, flat in the drawer
        { class: attrs.class ? 'app-box-shadow' : undefined },
        m(
          '.mb-3.mt-3',
          m(
            'ul.nav.flex-column.w-200',
            this.#entry(
              '/overview',
              path === '/overview',
              this.#plain(home, t('navigation.overview')),
            ),
            // the GDT list is the transactions' other half: the entry is marked, not its link
            this.#entry(
              '/transactions',
              path === '/transactions',
              this.#plain(layers, t('navigation.transactions')),
              {
                class: path === '/gdt' ? 'active-route' : undefined,
              },
            ),
            // a project account does not create (ES-021)
            member?.creationAllowed === false
              ? undefined
              : this.#entry(
                  '/contributions',
                  path.includes('contributions'),
                  this.#marked(people, t('creation'), 'creation-menu-icon'),
                  { 'data-test': 'creation-menu' },
                ),
            this.#entry('/send', path === '/send', this.#plain(send, t('navigation.send'))),
            CONFIG.MATCHING_ACTIVE
              ? this.#entry(
                  '/matching',
                  path.startsWith('/matching'),
                  this.#plain(handshake, t('navigation.matching')),
                )
              : undefined,
            this.#entry(
              '/contacts',
              path === '/contacts',
              this.#marked(chat, t('navigation.contacts'), 'chat-menu-icon'),
            ),
          ),
          m('hr.m-3'),
          m(
            'ul.nav.flex-column.w-100',
            this.#entry(
              '/support',
              path.startsWith('/support'),
              this.#marked(help, t('navigation.support'), 'support-menu-icon'),
              { 'data-test': 'support-menu' },
            ),
            m(
              'li.nav-item.mb-3.d-block',
              { 'data-test': 'settings-menu' },
              m(
                m.route.Link,
                {
                  href: '/settings',
                  class:
                    path === '/settings'
                      ? 'active-route router-link-exact-active nav-link'
                      : 'nav-link',
                },
                m(
                  '.sidebar-menu-item-wrapper',
                  m(
                    'div',
                    icon(cog, { class: 'svg-icon' }),
                    m('span.ms-2', t('navigation.settings')),
                  ),
                ),
              ),
            ),
            member?.role
              ? m(
                  'li.nav-item.mb-3.text-light',
                  m(
                    'a.nav-link[href=#]',
                    {
                      onclick: (event: Event) => {
                        event.preventDefault()
                        toAdmin()
                      },
                    },
                    this.#marked(shield, t('navigation.admin_area'), 'admin-menu-icon'),
                  ),
                )
              : undefined,
            m(
              'li.nav-item.fw-bold',
              { 'data-test': 'logout-menu' },
              m(
                'a.nav-link[href=#]',
                {
                  onclick: (event: Event) => {
                    event.preventDefault()
                    session.logout()
                  },
                },
                m(
                  '.sidebar-menu-item-wrapper',
                  icon(logout, { class: 'svg-icon logout-icon' }),
                  m('span.ms-2.logout-text', t('navigation.logout')),
                ),
              ),
            ),
          ),
        ),
      ),
      attrs.showLogo
        ? m(
            m.route.Link,
            { href: '/overview', class: 'sidebar-logo d-none d-lg-block' },
            m('img.b-img', {
              src: `${BASE_PATH}/img/brand/gradido-logo.png`,
              width: '144',
              alt: 'Logo',
            }),
          )
        : undefined,
    )
  }
}
