// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Legend, type Sign } from '@/components/ui/Legend'
import { t } from '@/i18n'

// the states of a contribution, as its rows sign them; the community's list shows no deleted one
const states = (deleted: boolean): [Sign, string][] => [
  [{ icon: 'bell-fill', variant: 'primary' }, t('contribution.alert.pending')],
  [{ icon: 'question', variant: '205' }, t('contribution.alert.in_progress')],
  [{ icon: 'check', variant: 'success' }, t('contribution.alert.confirm')],
  [{ icon: 'x-circle', variant: 'warning' }, t('contribution.alert.denied')],
  ...(deleted
    ? [[{ icon: 'trash', variant: 'danger' }, t('contribution.alert.deleted')] as [Sign, string]]
    : []),
]

/** Beside the contributions: what to write, and what the signs of the two lists say. */
export class ContributionsInfo implements m.ClassComponent<{ tab: string }> {
  view({ attrs: { tab } }: m.Vnode<{ tab: string }>) {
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
        m(Legend, { rows: states(true) }),
      )
    }
    if (tab === 'all-contributions') {
      return m(
        '.text-dark',
        m('h4.alert-heading', t('navigation.community')),
        m('p', t('contribution.alert.communityNoteList')),
        m(Legend, { rows: states(false) }),
      )
    }
    return undefined
  }
}
