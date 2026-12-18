import CONFIG from '@frontend/config'
import m from 'mithril'
import { icon } from '@/components/ui/icon'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { CommunityStatistics, communityStatisticsSchema } from '@/schema/statistics'
import people from '~icons/bi/people'

/** The community and its number of members, on the overview: asked only where it is drawn. */
export class CommunityMember implements m.ClassComponent {
  #memberCountResource: Resource<CommunityStatistics>

  constructor() {
    this.#memberCountResource = new Resource(() =>
      restRequest(
        (headers) => restClient.api['community-statistics'].get({ headers }),
        communityStatisticsSchema,
      ),
    )
  }

  oninit() {
    this.#memberCountResource.ensureLoaded()
  }
  onupdate() {
    this.#memberCountResource.ensureLoaded()
  }

  view() {
    const memberCount = this.#memberCountResource.value?.totalUsers
    return m(
      '.community-member.mt-3.mt-lg-0.position-relative.flex-grow-1.d-flex.flex-column',
      m(
        '.text-center.bg-gradido-gradient',
        m(
          'span.badge.position-absolute.mt--2.ms--5.px-3.bg-gradido-gradient',
          t('community.community'),
        ),
      ),
      m(
        '.community-member-box.bg-white.app-box-shadow.gradido-border-radius.p-4.border.border-success.flex-grow-1.d-flex.align-items-center',
        m(
          '.row.flex-grow-1.align-items-center',
          m('.col', m('.h4.mb-0', { 'data-test': 'community-name' }, CONFIG.COMMUNITY_NAME)),
          m(
            '.col-auto.border-start.border-dark.text-nowrap',
            { title: t('community.members'), 'data-test': 'community-member-count' },
            [
              icon(people),
              ' ',
              m(
                Placeholder,
                { type: PlaceholderType.Line, resource: this.#memberCountResource },
                memberCount,
              ),
              ' ',
            ],
            m('span.visually-hidden', t('community.members')),
          ),
        ),
      ),
    )
  }
}
