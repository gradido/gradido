// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { contributionsInProgressResultSchema } from 'shared/browser'
import { ContributionForm } from '@/components/contributions/ContributionForm'
import { ContributionList } from '@/components/contributions/ContributionList'
import { SegmentedNav } from '@/components/layout/dashboard/SegmentedNav'
import { AttachmentsDraft } from '@/components/thread/AttachmentsDraft'
import { icon, writeIcon } from '@/components/ui/icon'
import { toastInfo } from '@/components/ui/Toasts'
import { type ContributionDraft, contributionDraft } from '@/data/Contribution.logic'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import type { OwnContribution } from '@/schema'
import personSharp from '~icons/ion/person-sharp'
import peopleGroup from '~icons/mdi/people-group'

export const CONTRIBUTION_TABS = ['contribute', 'own-contributions', 'all-contributions']

export type ContributionsAttrs = { tab: string; page?: string }

/**
 * "Schöpfen": a new contribution or the change of one, the member's own, the community's.
 * Where the moderation asked back, it opens at the member's own and says so.
 */
export class Contributions implements m.ClassComponent<ContributionsAttrs> {
  // what is typed for a new contribution, and what is attached to it
  readonly #new = { draft: contributionDraft(), attachments: new AttachmentsDraft() }
  // the same of the contribution being changed, and the page of the own list it came from
  #editing?: {
    contribution: OwnContribution
    page: number
    draft: ContributionDraft
    attachments: AttachmentsDraft
  }

  // the page was left: an answer that comes after says nothing more
  #left = false

  oninit() {
    // a slow answer still leads there, from any tab of the page: the question back is to be seen
    restRequest(
      (headers) => restClient.api.contributions['in-progress-count'].get({ headers }),
      contributionsInProgressResultSchema,
    ).then((answer) => {
      if (this.#left || !answer.success || answer.value.count === 0) {
        return
      }
      if (m.route.param('tab') !== 'own-contributions') {
        m.route.set('/contributions/own-contributions')
      }
      toastInfo(t('contribution.alert.answerQuestionToast'))
    })
  }

  onremove() {
    this.#left = true
  }

  view({ attrs: { tab, page } }: m.Vnode<ContributionsAttrs>) {
    if (!CONTRIBUTION_TABS.includes(tab)) {
      m.route.set('/contributions/contribute', undefined, { replace: true })
      return null
    }
    const editing = this.#editing
    const shown = Number(page) || 1
    return m(
      '.contributions-page',
      m(
        '.mt--3',
        m(SegmentedNav, {
          items: [
            {
              route: '/contributions/contribute',
              label: t('community.submitContribution'),
              icon: writeIcon(),
            },
            {
              route: '/contributions/own-contributions',
              label: t('community.myContributions'),
              icon: icon(personSharp, { class: 'svg-icon' }),
            },
            {
              route: '/contributions/all-contributions',
              label: t('community.community'),
              icon: icon(peopleGroup, { class: 'svg-icon' }),
            },
          ],
        }),
        m(
          '.tab-content',
          tab === 'contribute'
            ? m(ContributionForm, {
                key: editing?.contribution.id ?? 'new',
                contribution: editing?.contribution,
                draft: (editing ?? this.#new).draft,
                attachments: (editing ?? this.#new).attachments,
                ondone:
                  editing &&
                  (() => {
                    this.#editing = undefined
                    m.route.set(
                      `/contributions/own-contributions/${editing.page}#contributionListItem-${editing.contribution.id}`,
                    )
                  }),
              })
            : m(ContributionList, {
                key: tab,
                community: tab === 'all-contributions',
                page: shown,
                onedit: (contribution, from) => {
                  this.#editing = {
                    contribution,
                    page: from,
                    draft: contributionDraft(contribution),
                    attachments: new AttachmentsDraft(contribution),
                  }
                  m.route.set('/contributions/contribute')
                },
              }),
        ),
      ),
    )
  }
}
