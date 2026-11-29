import './DashboardLayout.css'
import m from 'mithril'
import { isPhone } from '@/browser/viewport'
import { toAdmin } from '@/components/layout/AdminWayBackBar'
import { logoutSchema } from '@/data/Account.schema'
import { request } from '@/graphql/client'
import { logout as logoutDocument } from '@/graphql/member'
import { logout } from '@/store/Session'
import { App } from '../App'
import { BalanceCards } from './BalanceCards'
import { Breadcrumb } from './Breadcrumb'
import { ContentFooter } from './ContentFooter'
import { EmailConfirmationStrip } from './EmailConfirmationStrip'
import { MobileSidebar } from './MobileSidebar'
import { Navbar } from './Navbar'
import { QuickTools } from './QuickTools'
import { RightSide } from './RightSide'
import { SessionLogoutTimeout } from './SessionLogoutTimeout'
import { SettingsSidebar } from './SettingsMenu'
import { Sidebar } from './Sidebar'

export type DashboardLayoutAttrs = {
  /** The heading over the page; none where the page needs the room. */
  title?: string
  /** Navbar, heading and balance give their room to the page: everywhere, or on a phone. */
  bare?: true | 'phone'
  /** The menu of the settings stands in the place of the wallet's (on the desk). */
  settingsMenu?: true
  /** What the column beside the page says of it (RightSide). */
  aside?: m.Children
  /** The column's frame stands above the page on a phone too, its words hidden there. */
  asideOnPhone?: true
}

/**
 * The frame of every page for members: the navbar, the menu, the heading, the balance over the
 * pages where a member checks it, the column that explains the page, the footer. It stays from
 * page to page; what it shows of itself the row of routes.ts says that draws the page in it.
 */
export class DashboardLayout implements m.ClassComponent<DashboardLayoutAttrs> {
  // The page the phone's menu was opened on: it is open while that page is, so a page opened
  // from it, or by going back, shuts it.
  #menuOpenOn?: string

  // Signs out: the server first, then the wallet is loaded anew at the sign-in, whatever it said.
  async #signOut() {
    await request(logoutDocument, {}, logoutSchema)
    logout()
  }

  view({
    attrs: { title, bare, settingsMenu, aside, asideOnPhone },
    children,
  }: m.CVnode<DashboardLayoutAttrs>) {
    const menuOpen = this.#menuOpenOn === m.route.get()
    // a page that needs the room: without navbar and heading, everywhere or on a phone only
    // (`d-lg-flex`: what it lands on are rows)
    const chrome = bare === true ? 'd-none' : bare === 'phone' ? 'd-none d-lg-flex' : ''
    const section = m.route.get().split(/[/?#]/)[1]
    const carded = ['overview', 'send', 'transactions', 'gdt'].includes(section)
    return m(
      App,
      { requiresAuth: true },
      m(
        '.main-page',
        m(
          '.mx-lg-0',
          m(
            '.row',
            { class: chrome },
            m(
              '.col',
              m(Navbar, {
                class: 'main-navbar',
                menuOpen,
                ontogglemenu: () => {
                  this.#menuOpenOn = menuOpen ? undefined : m.route.get()
                },
              }),
            ),
          ),
          m(MobileSidebar, {
            open: menuOpen,
            onclose: () => {
              this.#menuOpenOn = undefined
            },
            onadmin: toAdmin,
            onlogout: this.#signOut,
          }),
          m(
            '.row.breadcrumb',
            { class: chrome },
            // the tools take the room the menu's column leaves above it; the phone has them in
            // the navbar
            m('.col-2.d-none.d-lg-block', m(QuickTools, { place: 'sidebar' })),
            m('.col-10', m(Breadcrumb, { title })),
          ),
          m(
            '.row.d-flex',
            // with nothing above it the air goes here, for the menu and the page together
            { fluid: '', class: bare === true ? 'pt-lg-4' : '' },
            // The settings' menu takes the main one's place on the desk, wider: a list with a state
            // beside each entry. Drawn on the desk only: on a phone the settings page is that list
            // (step 9), and the drawer keeps the main menu, the way back into the wallet.
            settingsMenu
              ? isPhone()
                ? undefined
                : m('.col-3.d-none.d-lg-block', m(SettingsSidebar, { onlogout: this.#signOut }))
              : m(
                  '.col-2.d-none.d-lg-block',
                  m(Sidebar, {
                    class: 'main-sidebar',
                    showLogo: bare === true,
                    onadmin: toAdmin,
                    onlogout: this.#signOut,
                  }),
                ),
            m(
              '.col',
              m(
                '.row.px-lg-3',
                m(
                  '.col-12',
                  m(
                    '.row.row-cols-12.d-lg-flex',
                    { class: chrome },
                    m('.col', m(BalanceCards, { section })),
                  ),
                ),
                // on a phone above the page, for creating and matching only: the support's words
                // there would stand over the form they explain. Each column is drawn only on the
                // side of the boundary where it is seen.
                isPhone() && aside && asideOnPhone
                  ? m(
                      '.col',
                      { class: bare === 'phone' ? 'd-none' : 'd-block d-lg-none' },
                      m(RightSide, aside),
                    )
                  : undefined,
                m(
                  '.col-12',
                  // the air under the cards; elsewhere the phone keeps the page close under its heading
                  m(
                    '.main-content',
                    { class: carded ? 'mt-3' : 'mt-0 mt-lg-3' },
                    // where the page begins, and gone where the page takes the whole screen
                    m(EmailConfirmationStrip, { class: chrome }),
                    children,
                  ),
                ),
              ),
            ),
            // beside the page only where its row hands one: an empty column took a quarter of
            // the widest screens from the page
            aside && !isPhone() ? m('.col-3.d-none.d-lg-block', m(RightSide, aside)) : undefined,
          ),
          m(
            '.row',
            { class: bare === 'phone' ? 'd-none d-lg-block' : '' },
            m('.col', m(ContentFooter)),
          ),
          m(SessionLogoutTimeout, { onlogout: this.#signOut }),
        ),
      ),
    )
  }
}
