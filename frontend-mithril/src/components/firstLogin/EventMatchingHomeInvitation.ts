import m from 'mithril'
import { Modal } from '@/components/ui/Modal'
import { session } from '@/data/Session'
import { request } from '@/graphql/client'
import { settleEventMatchingArrival } from '@/graphql/matching'
import { t } from '@/i18n'
import { settleEventMatchingArrivalSchema } from '@/schema/Matching'
import classes from './EventMatchingHomeInvitation.module.css'

/** Where a member who said yes is led: the home tab of the map, with "findable" switched on. */
export const SHOW_ME_ON_THE_MAP = '/matching/position?findable=yes'

/**
 * After a registration through an event link (`eventMatchingArrival` of the sign-in): the way
 * onto the map, to the people of the event.
 */
export class EventMatchingHomeInvitation implements m.ClassComponent {
  oncreate() {
    // it had the screen: the account forgets it; a lost answer only invites again at the next sign-in
    request(settleEventMatchingArrival, {}, settleEventMatchingArrivalSchema)
    // the first creation waits for the next sign-in: one ask at a time
    session.setMapInvitationShown()
  }

  #finish() {
    session.updateMember({ eventMatchingArrival: null })
  }

  view() {
    return m(
      Modal,
      {
        title: m('span', { style: { fontSize: '18px' } }, t('eventMatching.home.title')),
        centered: true,
        onclose: () => this.#finish(),
        'data-test': 'event-matching-home-invitation',
        footer: m('.window-buttons', { class: classes['window-buttons'] }, [
          m(
            'button.btn.btn-secondary',
            {
              type: 'button',
              'data-test': 'event-matching-home-later',
              onclick: () => this.#finish(),
            },
            t('matching.find.later'),
          ),
          m(
            'button.btn.btn-gradido',
            {
              type: 'button',
              'data-test': 'event-matching-home-show-me',
              onclick: () => {
                this.#finish()
                m.route.set(SHOW_ME_ON_THE_MAP)
              },
            },
            t('matching.invitation.go'),
          ),
        ]),
      },
      m(
        'p.mb-0',
        { 'data-test': 'event-matching-home-text' },
        t('eventMatching.home.text', {
          sentence: `${t('matching.type.interesse.prefix')} ${session.state.member?.eventMatchingArrival}`,
        }),
      ),
    )
  }
}
