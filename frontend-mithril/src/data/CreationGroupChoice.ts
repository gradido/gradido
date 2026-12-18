// AI-GENERATED — not an architecture reference
import { creationGroupLabel, sortedByCreationGroupLabel } from '@frontend/utils/creationGroupLabel'
import { locale, t } from '@/i18n'
import type { CreationGroup } from '@/schema'

/**
 * The choice of the group a new contribution or a support request goes to: none, or one of
 * the community's, the one the server suggests chosen until the member chooses. The groups
 * come with the question of the form that offers them (`take`).
 */
export class CreationGroupChoice {
  groups: CreationGroup[] = []
  /** the id of the group chosen, null for none */
  chosen: number | null = null

  take({
    creationGroups,
    suggestedCreationGroup,
  }: {
    creationGroups: CreationGroup[]
    suggestedCreationGroup: CreationGroup | null
  }) {
    this.groups = creationGroups
    this.chosen ??= suggestedCreationGroup?.id ?? null
  }

  get options() {
    return [
      { value: null, text: t('contribution.creationGroup.none') },
      ...sortedByCreationGroupLabel(this.groups, locale).map((group) => ({
        value: group.id,
        text: creationGroupLabel(group),
      })),
    ]
  }

  /** the chosen group's name, `''` for none */
  get label() {
    const group = this.groups.find((one) => one.id === this.chosen)
    return group ? creationGroupLabel(group) : ''
  }
}
