// AI-GENERATED — not an architecture reference
import m from 'mithril'
import { Dropdown } from '@/components/ui/Dropdown'
import type { Community } from '@/schema'

export type CommunitySwitchAttrs = {
  communities: Community[]
  chosen: Community
  /** the community is settled (by the address, or the only one): its name, nothing to choose */
  fixed?: boolean
  onchoose: (community: Community) => void
}

/** Where the Gradido goes: a choice among the communities that can be reached. */
export class CommunitySwitch implements m.ClassComponent<CommunitySwitchAttrs> {
  view({ attrs: { communities, chosen, fixed, onchoose } }: m.Vnode<CommunitySwitchAttrs>) {
    if (fixed || communities.length < 2) {
      return m(
        '.community-switch.mb-4.mt-2',
        m('.row', m('.col.fw-bold', { title: chosen.description }, chosen.name)),
      )
    }
    return m(
      '.community-switch',
      m(
        Dropdown,
        { buttonContent: chosen.name, noFlip: true },
        communities.map((community) =>
          m(
            'li',
            { role: 'none' },
            m(
              'button.dropdown-item',
              {
                type: 'button',
                role: 'menuitem',
                tabindex: -1,
                title: community.description,
                class: community.uuid === chosen.uuid ? 'active' : '',
                'aria-current': community.uuid === chosen.uuid ? 'true' : undefined,
                onclick: () => onchoose(community),
              },
              community.name,
            ),
          ),
        ),
      ),
    )
  }
}
