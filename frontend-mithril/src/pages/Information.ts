// AI-GENERATED — not an architecture reference
import CONFIG from '@frontend/config'
import { creationGroupLabel } from '@frontend/utils/creationGroupLabel'
import m from 'mithril'
import { toastError } from '@/components/ui/Toasts'
import { staffSections } from '@/data/Staff.logic'
import { t } from '@/i18n'
import { restClient, restRequest } from '@/rest/client'
import { type CreationGroup, communityFactsSchema, type Staff } from '@/schema'

/** The community's page of facts: its address, who administers and moderates it, its support. */
export class Information implements m.ClassComponent {
  #staff: Staff = []
  #groups: CreationGroup[] = []

  oninit() {
    restRequest(
      (headers) => restClient.api['community-facts'].get({ headers }),
      communityFactsSchema,
    ).then((answer) => {
      if (!answer.success) {
        return toastError(answer.error.message)
      }
      this.#staff = answer.value.staff
      this.#groups = answer.value.creationGroups
    })
  }

  #names(staff: Staff) {
    return staff.map((member, index) => m('li', { key: index }, member.alias))
  }

  view() {
    const sections = staffSections(this.#staff, this.#groups)
    const mail = CONFIG.COMMUNITY_SUPPORT_MAIL
    const moderated = (title: string, staff: Staff) =>
      staff.length > 0 && m('.mb-3', m('.fw-bold', title), m('ul.mb-0', this.#names(staff)))
    return m(
      '.info-statistic',
      m(
        '.container.bg-white.app-box-shadow.gradido-border-radius.p-4.mt--3',
        m('div', t('communityInfo')),
        m('.h3', CONFIG.COMMUNITY_DESCRIPTION),
        m('div', m('a', { href: CONFIG.COMMUNITY_URL }, CONFIG.COMMUNITY_URL)),
        m('hr'),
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
        m('hr'),
        m('.h3', t('contact')),
        m('a', { href: `mailto:${mail}` }, mail),
      ),
    )
  }
}
