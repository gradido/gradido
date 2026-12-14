import CONFIG from '@frontend/config'
import m from 'mithril'
import { confirmationDeadline } from '@/data/Member.logic'
import { ClosableFirstLoginWindow, session } from '@/data/Session'
import { Member } from '@/schema'
import { AliasFirstChoice } from './AliasFirstChoice'
import { EmailConfirmationReminder } from './EmailConfirmationReminder'
import { EventMatchingHomeInvitation } from './EventMatchingHomeInvitation'
import { FirstCreation } from './FirstCreation'

/**
 * The windows a member meets on their first logins, one on screen at a time, the first due.
 * Whether each is due, the sign-in says (the member's fields); one closed without an answer waits
 * for the next start (`firstLoginClosed` of the session). None in the settings: correcting the
 * address and the name lives there, and a window on top would wall off the way.
 */
export class FirstLoginWindows implements m.ClassComponent {
  #isEmailNeedConfirmation(member: Member): boolean {
    const deadline = confirmationDeadline(member)
    // the strip on the page redraws as the deadline passes
    return Boolean(deadline && Date.now() > deadline.getTime())
  }
  #isAliasNeedConfirmation(member: Member, closed: ClosableFirstLoginWindow[]): boolean {
    return Boolean(member.alias) && member.aliasSettled === false && !closed.includes('alias')
  }
  #isMapNeedInvitation(member: Member): boolean {
    // who stands on the map already is not invited onto it
    return (
      Boolean(CONFIG.MATCHING_ACTIVE && member.eventMatchingArrival) &&
      !(member.gmsAllowed && member.userLocation)
    )
  }
  #isNeedFirstCreation(member: Member, closed: ClosableFirstLoginWindow[]): boolean {
    return (
      member.firstCreationEligible === true &&
      !closed.includes('firstCreation') &&
      !(this.#isMapNeedInvitation(member) || session.state.mapInvitationShown)
    )
  }
  view() {
    const member = session.member
    if (!member) {
      return null
    }
    const closed = session.closedFirstLoginWindows
    const path = m.route.get()
    if (this.#isEmailNeedConfirmation(member)) {
      return m(EmailConfirmationReminder)
    } else if (this.#isAliasNeedConfirmation(member, closed)) {
      return m(AliasFirstChoice)
    } else if (this.#isMapNeedInvitation(member) && !path.startsWith('/matching/position')) {
      return m(EventMatchingHomeInvitation)
    } else if (this.#isNeedFirstCreation(member, closed)) {
      return m(FirstCreation)
    }
  }
}
