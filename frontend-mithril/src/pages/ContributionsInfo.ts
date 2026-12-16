// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Legend, type Sign } from '@/components/ui/Legend'
import { CONTRIBUTION_SIGNS } from '@/data/Contribution.logic'
import { t } from '@/i18n'

export type ContributionsInfoAttrs = { tab: string }

/** Beside the contributions: what to write, and what the signs of the two lists say. */
export class ContributionsInfo implements m.ClassComponent<ContributionsInfoAttrs> {
  // the states of a contribution, as its rows sign them; the community's list shows no deleted one
  #states(deleted: boolean): [Sign, string][] {
    return [
      [CONTRIBUTION_SIGNS.PENDING, t('contribution.alert.pending')],
      [CONTRIBUTION_SIGNS.IN_PROGRESS, t('contribution.alert.in_progress')],
      [CONTRIBUTION_SIGNS.CONFIRMED, t('contribution.alert.confirm')],
      [CONTRIBUTION_SIGNS.DENIED, t('contribution.alert.denied')],
      ...(deleted
        ? [[CONTRIBUTION_SIGNS.DELETED, t('contribution.alert.deleted')] as [Sign, string]]
        : []),
    ]
  }

  view({ attrs: { tab } }: m.Vnode<ContributionsInfoAttrs>) {
    if (tab === 'contribute') {
      return m(
        '.text-dark',
        m('h3', t('contribution.formText.yourContribution')),
        t('contribution.formText.bringYourTalentsTo'),
        m('.my-3', m('b', t('contribution.formText.describeYourCommunity'))),
      )
    }
    if (tab === 'own-contributions') {
      return m(
        '.text-dark',
        m('h4.alert-heading', t('community.myContributions')),
        m('p', t('contribution.alert.myContributionNoteList')),
        m(Legend, { rows: this.#states(true) }),
      )
    }
    if (tab === 'all-contributions') {
      return m(
        '.text-dark',
        m('h4.alert-heading', t('navigation.community')),
        m('p', t('contribution.alert.communityNoteList')),
        m(Legend, { rows: this.#states(false) }),
      )
    }
    return undefined
  }
}
