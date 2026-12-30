// AI-GENERATED — not an architecture reference
import { creationGroupLabels } from '@frontend/utils/creationGroupLabel'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import type { Sign } from '@/components/ui/Legend'
import { VariantIcon } from '@/components/ui/VariantIcon'
import { formatGddForView } from '@/components/ui/viewHelper'
import { CONTRIBUTION_SIGNS, hoursOf } from '@/data/Contribution.logic'
import { d, locale, t } from '@/i18n'
import type { CommunityContribution, ContributionStatus } from '@/schema'
import arrowDownCircle from '~icons/bi/arrow-down-circle'
import arrowUpCircle from '~icons/bi/arrow-up-circle'
import classes from './ContributionRow.module.css'

// whole names: PurgeCSS keeps only names it finds
const BADGE: Record<ContributionStatus, string> = {
  PENDING: 'text-bg-primary',
  IN_PROGRESS: 'text-bg-205',
  CONFIRMED: 'text-bg-success',
  DENIED: 'text-bg-warning',
  DELETED: 'text-bg-danger',
}

type RowAction = { onclick: () => void; svg: string; word: string; class?: string }

export type ContributionRowAttrs = {
  contribution: CommunityContribution
  /** in the community's list: no question to answer, a denial said */
  community?: boolean
  // one of the member's own:
  /** its words with what is attached to them; the community's list shows the memo alone */
  words?: m.Children
  /** the places of "Löschen", "bearbeiten" and "Chat": each empty where it does not apply */
  actions?: (RowAction | false)[]
  /** the thread's state: open, shut, or none to open */
  threadOpen?: boolean
  onthread?: () => void
  thread?: m.Children
}

/** A list's round sign of a state: `badge` its colour, named whole (`text-bg-primary`). */
export function statusBadge(sign: Sign, badge: string) {
  return m(
    'span.b-avatar.rounded-5.badge',
    { class: badge, style: { width: '4.55em', height: '4.55em' } },
    m('span.b-avatar-custom', m(VariantIcon, { icon: sign.icon, variant: 'white' })),
  )
}

/** The groups a row is filed in, or that it is in none. */
export function groupLine(label: string) {
  return m(
    '.mt-3.fw-bold',
    label
      ? m('span', label)
      : m('span.fw-normal.fst-italic.text-muted', t('contribution.creationGroup.none')),
  )
}

/** What makes a row's action a button to the keys as well: Enter and Space click it. */
export function clickable(onclick: () => void) {
  return {
    role: 'button',
    tabindex: 0,
    onclick,
    onkeydown: (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onclick()
      }
    },
  }
}

/** The arrow that opens and shuts a row's thread. */
export function threadArrow(open: boolean, onclick: () => void) {
  return m(
    'div',
    // the icon is hidden from screen readers: the name and the state are said here
    { ...clickable(onclick), 'aria-label': t('Chat'), 'aria-expanded': String(open) },
    m(
      '.collapse-icon.text-end',
      open
        ? icon(arrowUpCircle, { class: 'text-black h1' })
        : icon(arrowDownCircle, { class: 'text-muted h1' }),
    ),
  )
}

/**
 * One contribution in a list: its sign, number, day, groups and words, the hours and the
 * amount; under the member's own the actions and the thread.
 */
export class ContributionRow implements m.ClassComponent<ContributionRowAttrs> {
  view({ attrs }: m.Vnode<ContributionRowAttrs>) {
    const { contribution, community, words, actions, threadOpen, onthread, thread } = attrs
    const status = contribution.contributionStatus
    const questioned = !community && status === 'IN_PROGRESS'
    return m(
      'div',
      m(
        '.contribution-list-item.bg-white.app-box-shadow.gradido-border-radius.pt-3.px-3',
        {
          class: `${classes['contribution-list-item']} ${questioned ? 'pulse border border-205' : ''}`,
        },
        m(
          '.row',
          m('.col-md-2.col-lg-2.col-3', statusBadge(CONTRIBUTION_SIGNS[status], BADGE[status])),
          m(
            '.col',
            // the number names the contribution in the community's list, where no name stands
            m(
              '.small.text-muted',
              { class: community ? 'me-3' : '', 'data-test': 'contribution-number' },
              t('contribution.number', { number: contribution.id }),
            ),
            m('.small', d(contribution.contributionDate, 'short')),
            groupLine(creationGroupLabels(contribution.creationGroups, locale)),
          ),
          // as wide as in a support request's row: from a tablet on under the amount, not beside
          // it; on a phone the amount stands below
          m(
            '.col-9.offset-3.col-md-9.offset-md-2.order-md-last',
            words ?? m('.mb-3.text-break.word-break', contribution.memo),
            (contribution.updatedBy ?? 0) > 0 && m('.mt-2.mb-2.small', t('moderatorChangedMemo')),
            questioned &&
              m(
                '.text-danger.pointer.hover-font-bold',
                { onclick: onthread },
                `${t('contribution.alert.answerQuestion')} `,
                m('br'),
                ` ${t('answerNow')}`,
              ),
          ),
          m(
            '.col-md-3.col-lg-3.offset-3.offset-lg-0.offset-md-0.col-9',
            m(
              '.small',
              `${t('creation')} ${t('(')}${hoursOf(contribution.amount)} ${t('h')}${t(')')}`,
            ),
            community &&
              status === 'DENIED' &&
              m(
                '.fw-bold',
                m(VariantIcon, { icon: 'x-circle', variant: 'danger' }),
                ` ${t('contribution.alert.denied')}`,
              ),
            !community && status === 'DELETED'
              ? m('.small', t('contribution.deleted'))
              : m('.fw-bold', formatGddForView(contribution.amount)),
          ),
          m(
            '.col-md-1.col-lg-1.col-12.text-end.align-items-center',
            threadOpen !== undefined && onthread && threadArrow(threadOpen, onthread),
          ),
        ),
        actions &&
          m(
            '.row.p-2',
            actions.map((action, index) =>
              m(
                '.col-4.text-center',
                { key: index },
                action &&
                  m(
                    '.pointer.d-flex.flex-column.align-items-center',
                    { class: action.class, ...clickable(action.onclick) },
                    icon(action.svg),
                    m('div', action.word),
                  ),
              ),
            ),
          ),
        thread,
        m('.pb-3'),
      ),
    )
  }
}
