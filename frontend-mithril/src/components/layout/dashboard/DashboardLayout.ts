import './DashboardLayout.css'
import m from 'mithril'
import { isPhone } from '@/browser/viewport'
import { FirstLoginWindows } from '@/components/firstLogin/FirstLoginWindows'
import { AvatarZoom } from '@/components/member/AvatarZoom'
import { SessionStateType, session } from '@/data/Session'
import { App } from '../App'
import { AboveContentRow } from './AboveContentRow'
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
  /** The page stands in the heading's place on the desk, level with the tools. */
  atHeading?: true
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
  // TODO: make the code simpler
  #menuOpenOn?: string

  view({
    attrs: { title, atHeading, bare, settingsMenu, aside, asideOnPhone },
    children,
  }: m.CVnode<DashboardLayoutAttrs>) {
    // another page shuts the drawer for good: coming back to the one it was opened on does not
    // open it again. So does a window grown to the desk's width, which has its menu beside the
    // page and no opener: the drawer would stand over the page, and its hold keep it from scrolling.
    if (this.#menuOpenOn !== m.route.get() || !isPhone()) {
      this.#menuOpenOn = undefined
    }
    const menuOpen = this.#menuOpenOn !== undefined
    // a page that needs the room: without navbar and heading, everywhere or on a phone only
    // (`d-lg-flex`: what it lands on are rows)
    const chrome = bare === true ? 'd-none' : bare === 'phone' ? 'd-none d-lg-flex' : ''
    // TODO: instable, find a more elegant solution
    const section = m.route.get().split(/[/?#]/)[1]
    // on change, update also array in BalanceCards
    // TODO: find a better place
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
                : m('.col-3.d-none.d-lg-block', m(SettingsSidebar))
              : m(
                  '.col-2.d-none.d-lg-block',
                  m(Sidebar, {
                    class: 'main-sidebar',
                    showLogo: bare === true,
                  }),
                ),
            m(
              '.col',
              m('.row.px-lg-3', [
                carded
                  ? m(
                      '.col-12',
                      m(
                        '.row.row-cols-12.d-lg-flex',
                        { class: chrome },
                        m('.col', m(AboveContentRow, { section })),
                      ),
                    )
                  : undefined,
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
                    {
                      class: [carded ? 'mt-3' : 'mt-0 mt-lg-3', atHeading && 'content-at-heading']
                        .filter(Boolean)
                        .join(' '),
                    },
                    // where the page begins, and gone where the page takes the whole screen
                    m(EmailConfirmationStrip, { class: chrome }),
                    children,
                  ),
                ),
              ]),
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
          // with a lite token the full one's end falls back to the lite session: nothing to count down
          !session.authTokenLite ? m(SessionLogoutTimeout) : undefined,
          m(AvatarZoom),
          // The questions behind them are a full session's to ask, also one that keeps a lite
          // token ("stay signed in"). None stands over the settings and the support, the ways out
          // of the address's window, which cannot be closed.
          session.getSessionStateType() === SessionStateType.Full &&
            section !== 'settings' &&
            section !== 'support'
            ? m(FirstLoginWindows)
            : undefined,
        ),
      ),
    )
  }
}
