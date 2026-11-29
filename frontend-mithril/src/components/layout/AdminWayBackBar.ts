import './AdminWayBackBar.css'
import m from 'mithril'
import { goBackToAdmin } from '@/browser/admin'
import { icon } from '@/components/ui/icon'
import { t } from '@/i18n'
import { adminLastRoute } from '@/store/AdminLastRoute'
import { authToken, logout, session } from '@/store/Session'
import arrowLeft from '~icons/bi/arrow-left'

/** The admin interface for a moderator: to the page they came from, else to its start. */
export function toAdmin() {
  goBackToAdmin(authToken.state?.token ?? '', adminLastRoute.get(), logout)
}

/**
 * "Back to the admin" over every page, for a moderator the admin interface sent here
 * (`?admin=<its page>`): the page is kept for this tab and member, and leaves the address.
 */
export class AdminWayBackBar implements m.ClassComponent {
  // Each page opened is read for the admin's page; the class on <html> moves the page and the
  // windows under the fixed bar.
  #take() {
    const query = new URLSearchParams(location.search)
    if (adminLastRoute.remember(query.get('admin'))) {
      query.delete('admin')
      m.route.set(`${location.pathname}${query.size ? `?${query}` : ''}${location.hash}`, null, {
        replace: true,
      })
    }
    document.documentElement.classList.toggle('has-admin-way-back', this.#back() !== null)
  }

  #back() {
    // only a moderator came from the admin interface: a link with `?admin=` offers nobody else
    // a way there, which would hand their token to it
    return authToken.state && session.state.member?.role ? adminLastRoute.get() : null
  }

  oncreate() {
    this.#take()
  }

  onupdate() {
    this.#take()
  }

  onremove() {
    document.documentElement.classList.remove('has-admin-way-back')
  }

  view() {
    return this.#back()
      ? m(
          'button.admin-way-back',
          { type: 'button', 'data-test': 'admin-way-back', onclick: toAdmin },
          icon(arrowLeft),
          m('span', t('adminWayBack')),
        )
      : null
  }
}
