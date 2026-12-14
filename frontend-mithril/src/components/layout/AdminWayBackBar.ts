/* AI-GENERATED — not an architecture reference */
import { BASE_PATH } from '@/browser/basePath'
import './AdminWayBackBar.css'
import m from 'mithril'
import { toAdmin } from '@/browser/admin'
import { icon } from '@/components/ui/icon'
import { session } from '@/data/Session'
import { t } from '@/i18n'
import { adminLastRoute } from '@/store/AdminLastRoute'
import arrowLeft from '~icons/bi/arrow-left'

/**
 * "Back to the admin" over every page, for a moderator the admin interface sent here
 * (`?admin=<its page>`): the page is kept for this tab and member, and leaves the address.
 */
export class AdminWayBackBar implements m.ClassComponent {
  // Each page opened is read for the admin's page; the class on <html> moves the page and the
  // windows under the fixed bar.
  // AI-GENERATED — not an architecture reference
  #take() {
    const query = new URLSearchParams(location.search)
    if (adminLastRoute.remember(query.get('admin'))) {
      query.delete('admin')
      m.route.set(
        `${location.pathname.slice(BASE_PATH.length)}${query.size ? `?${query}` : ''}${location.hash}`,
        null,
        {
          replace: true,
        },
      )
    }
    document.documentElement.classList.toggle('has-admin-way-back', this.#isEnabled())
  }

  #isEnabled(): boolean {
    // only a moderator came from the admin interface: a link with `?admin=` offers nobody else
    // a way there, which would hand their token to it
    return session.isModerator() && adminLastRoute.get() != null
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
    return this.#isEnabled()
      ? m(
          'button.admin-way-back',
          { type: 'button', 'data-test': 'admin-way-back', onclick: toAdmin },
          icon(arrowLeft),
          m('span', t('adminWayBack')),
        )
      : null
  }
}
