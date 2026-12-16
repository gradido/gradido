import '@/assets/fonts/afacad/afacad.css'
import './Navbar.css'
import CONFIG from '@frontend/config'
import { inLogoFace } from '@frontend/utils/logoFace'
import m from 'mithril'
import { BASE_PATH } from '@/browser/basePath'
import { AvatarButton } from '@/components/member/AvatarButton'
import { GradidoAddressCopy } from '@/components/member/GradidoAddressCopy'
import { icon } from '@/components/ui/icon'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import cog from '~icons/mdi/settings'
import classes from './Navbar.module.css'
import { QuickTools } from './QuickTools'

export type NavbarAttrs = {
  /** The phone's menu is open: the opener says so. */
  menuOpen: boolean
  ontogglemenu: () => void
  class?: string
}

/**
 * The bar over the pages for members: the coin and the community's name, home; on a phone the
 * till tools and the menu's opener; the member's face, name (to the settings) and Gradido
 * address. The marks of the beat on the opener come with it (todo.md, step 15).
 */
export class Navbar implements m.ClassComponent<NavbarAttrs> {
  #observer?: ResizeObserver

  // The leaves begin where the community's name ends, on the desk's narrow widths: a name is
  // as long as its community calls itself. Written onto the picture, not drawn: it is a size.
  oncreate({ dom }: m.VnodeDOM<NavbarAttrs>) {
    const home = dom.querySelector('.navbar-home')
    const leaves = dom.querySelector<HTMLElement>('.sheet-img')
    if (!home || !leaves) {
      return
    }
    this.#observer = new ResizeObserver(() => {
      const { right, width } = home.getBoundingClientRect()
      const end = width > 0 ? Math.round(right - dom.getBoundingClientRect().left) : 0
      leaves.style.setProperty('--brand-end', `${end}px`)
    })
    this.#observer.observe(home)
  }

  onremove() {
    this.#observer?.disconnect()
  }

  view({ attrs }: m.Vnode<NavbarAttrs>) {
    const { member } = session.state
    // between a sign-out and the page loaded anew: nobody to show
    if (!member) {
      return null
    }
    const name = `${member.firstName ?? ''} ${member.lastName ?? ''}`
    const home = m.route.get() === '/overview'
    return m(
      '.navbar-component',
      { class: [classes['navbar-component'], attrs.class].join(' ') },
      m(
        '.navbar-element',
        m(
          'nav.navbar.navbar-expand-lg.pe-4',
          m(
            '.container-fluid.p-0',
            m(
              '.navbar-brand',
              // the coin and the community's name: which community the member is in
              m(
                m.route.Link,
                {
                  href: '/overview',
                  class: home
                    ? 'active router-link-exact-active navbar-home mt-lg--2 mt-3 mb-3 d-none d-lg-flex zindex10'
                    : 'navbar-home mt-lg--2 mt-3 mb-3 d-none d-lg-flex zindex10',
                  'aria-current': home ? 'page' : undefined,
                  'data-test': 'navbar-home',
                },
                m('img.navbar-coin', { src: `${BASE_PATH}/img/brand/gradido-coin.png`, alt: '' }),
                m(
                  'span.navbar-community',
                  {
                    // a name the typeface cannot spell is set in the page's font
                    class: inLogoFace(CONFIG.COMMUNITY_NAME) ? undefined : 'navbar-community-plain',
                    'data-test': 'navbar-community',
                  },
                  CONFIG.COMMUNITY_NAME,
                ),
              ),
              m(
                '.d-block.d-lg-none',
                m(QuickTools, { place: 'navbar' }),
                m(
                  'button.navbar-menu-opener',
                  {
                    type: 'button',
                    'aria-controls': 'sidebar-mobile',
                    'aria-expanded': String(attrs.menuOpen),
                    'data-test': 'navbar-menu-opener',
                    onclick: attrs.ontogglemenu,
                  },
                  m('span.visually-hidden', t('navigation.menu')),
                  m('span.navbar-toggler-icon.h2'),
                ),
              ),
            ),
            m('img.b-img.sheet-img.position-absolute.zindex-1', {
              src: `${BASE_PATH}/img/template/Blaetter.png`,
              loading: 'eager',
              'data-test': 'navbar-leaves',
            }),
            m(
              'ul.navbar-nav.ms-auto',
              { right: '' },
              m(
                'div',
                m(
                  '.d-flex.flex-column.align-items-end.text-end',
                  m('.ms-auto', m(AvatarButton, { member })),
                  // the name leads to the settings, the cog says so
                  m(
                    m.route.Link,
                    {
                      href: '/settings',
                      class: 'navbar-like-link navbar-settings-link mt-3',
                      'data-test': 'navbar-item-username',
                    },
                    m('span', name),
                    icon(cog, {
                      class: 'navbar-settings-cog flex-shrink-0 opacity-75',
                      'data-test': 'navbar-item-settings-cog',
                    }),
                  ),
                  m(
                    '.small.navbar-like-link.pointer.mt-1',
                    { 'data-test': 'navbar-item-gradido-address' },
                    m(GradidoAddressCopy, { alias: member.alias ?? member.gradidoID }),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    )
  }
}
