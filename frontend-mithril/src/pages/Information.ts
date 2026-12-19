// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { creationGroupLabel } from '@frontend/utils/creationGroupLabel'
import m from 'mithril'
import { Placeholder, PlaceholderType } from '@/components/ui/Placeholder'
import { Resource } from '@/data/Resource'
import { staffSections } from '@/data/Staff.logic'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { type CommunityFacts, communityFactsSchema, type Staff } from '@/schema'

/** The community's page of facts: its address, who administers and moderates it, its support. */
export class Information implements m.ClassComponent {
  #facts = new Resource(() =>
    restRequest(
      (headers) => restClient.api['community-facts'].get({ headers }),
      communityFactsSchema,
    ),
  )

  oninit() {
    this.#facts.ensureLoaded()
  }

  #names(staff: Staff) {
    return staff.map((member, index) => m('li', { key: index }, member.alias))
  }

  #staffSections({ staff, creationGroups }: CommunityFacts) {
    const sections = staffSections(staff, creationGroups)
    const moderated = (title: string, staff: Staff) =>
      staff.length > 0 && m('.mb-3', m('.fw-bold', title), m('ul.mb-0', this.#names(staff)))
    return [
      m('.h3', t('community.admins')),
      m('ul', this.#names(sections.admins)),
      m('.h3', t('community.groupsAndModerators')),
      sections.groups.map(({ group, moderators }) =>
        m(
          '.mb-3',
          { key: group.tag },
          m('.fw-bold', creationGroupLabel(group)),
          moderators.length > 0
            ? m('ul.mb-0', this.#names(moderators))
            : m('.fst-italic.text-muted', t('community.noModerators')),
        ),
      ),
      moderated(t('community.moderatorsUntagged'), sections.untagged),
      moderated(t('community.moderatorsAllGroups'), sections.allGroups),
    ]
  }

  view() {
    const mail = CONFIG.COMMUNITY_SUPPORT_MAIL
    const facts = this.#facts.value
    return m(
      '.info-statistic',
      m(
        '.container.bg-white.app-box-shadow.gradido-border-radius.p-4.mt--3',
        m('div', t('communityInfo')),
        m('.h3', CONFIG.COMMUNITY_DESCRIPTION),
        m('div', m('a', { href: CONFIG.COMMUNITY_URL }, CONFIG.COMMUNITY_URL)),
        m('hr'),
        facts
          ? this.#staffSections(facts)
          : m(
              'div',
              { 'aria-busy': String(this.#facts.isLoading()) },
              m(Placeholder, {
                type: PlaceholderType.Block,
                height: '12rem',
                resource: this.#facts,
              }),
            ),
        m('hr'),
        m('.h3', t('contact')),
        m('a', { href: `mailto:${mail}` }, mail),
      ),
    )
  }
}
