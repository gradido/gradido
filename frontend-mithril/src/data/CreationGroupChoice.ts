// AI-GENERATED — not an architecture reference
import { creationGroupLabel } from '@frontend/utils/creationGroupLabel'
import { t } from '@/i18n'
import type { CreationGroup } from '@/schema'

/**
 * The choice of the group a new contribution or a support request goes to: none, or one of
 * the community's, the one the server suggests chosen until the member chooses. The groups
 * come with the question of the form that offers them (`take`).
 */
export class CreationGroupChoice {
  groups: CreationGroup[] = []
  /** the tag chosen, `''` for none */
  chosen = ''

  take({
    creationGroups,
    suggestedCreationGroup,
  }: {
    creationGroups: CreationGroup[]
    suggestedCreationGroup: CreationGroup | null
  }) {
    this.groups = creationGroups
    this.chosen ||= suggestedCreationGroup?.tag ?? ''
  }

  get options() {
    return [
      { value: '', text: t('contribution.creationGroup.none') },
      ...this.groups.map((group) => ({ value: group.tag, text: creationGroupLabel(group) })),
    ]
  }

  /** the chosen group's name, `''` for none */
  get label() {
    const group = this.groups.find((one) => one.tag === this.chosen)
    return group ? creationGroupLabel(group) : ''
  }
}
