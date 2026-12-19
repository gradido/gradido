// AI-GENERATED — not an architecture reference
import { useQuery } from '@vue/apollo-composable'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  creationGroups as creationGroupsQuery,
  suggestedCreationGroup as suggestedCreationGroupQuery,
} from '@/graphql/contributions.graphql'
import { creationGroupLabel, sortedByCreationGroupLabel } from '@/utils/creationGroupLabel'

type CreationGroup = { id: number; tag: string; name: string | null }

/**
 * The creation-group field, as the contribution form and the support form both have it. Options
 * come from the canonical list -- every group stays choosable, including quiet ones, otherwise a
 * dormant group could never be woken up --, "(no group)" first. Pre-filled with the member's own
 * last statement, derived in the backend, unless something is already chosen.
 *
 * `suggest` is false where nothing is to be pre-filled (a contribution being edited): then the
 * suggestion is not even asked for. `initialTag`: the group a contribution being edited is in,
 * chosen once the groups are known (`startedWith`), as its row names it. Until the suggestion or
 * that group is here, or could not be read, nothing can be chosen and nothing sent (`pending`).
 */
export function useCreationGroupChoice({
  initial = null as number | null,
  initialTag = null as string | null,
  suggest = true,
} = {}) {
  const { t, locale } = useI18n()
  // the cache first, then the server: a group made since the list was kept has to be offered
  const { result: creationGroupsResult, loading: creationGroupsLoading } = useQuery(
    creationGroupsQuery,
    {},
    { fetchPolicy: 'cache-and-network' },
  )
  // Asked of the server every time, never taken from the cache. Submitting swaps a form out for
  // its success screen, so coming back mounts a fresh one -- and a cached answer would be the one
  // from BEFORE the submission. That is what put the old group back after someone had just
  // switched to "no group". Note that cache-and-network would not do: it hands over the stale
  // value first, and by the time the real answer lands the field is filled, so the guard below
  // refuses to correct it.
  const { result: suggestedCreationGroupResult, loading: suggestionLoading } = useQuery(
    suggestedCreationGroupQuery,
    {},
    { fetchPolicy: 'no-cache', enabled: suggest },
  )

  const selected = ref<number | null>(initial)

  const groups = computed<CreationGroup[]>(() => creationGroupsResult.value?.creationGroups ?? [])

  const options = computed(() => [
    { value: null, text: t('contribution.creationGroup.none') },
    ...sortedByCreationGroupLabel(groups.value, locale.value).map((creationGroup) => ({
      value: creationGroup.id,
      text: creationGroupLabel(creationGroup),
    })),
  ])

  /** How the chosen group is named; '' for "(no group)". */
  const selectedLabel = computed(() => {
    const group = groups.value.find((creationGroup) => creationGroup.id === selected.value)
    return group ? creationGroupLabel(group) : ''
  })

  const startedWith = computed(
    () => groups.value.find((creationGroup) => creationGroup.tag === initialTag)?.id ?? initial,
  )
  // a choice of "(no group)" made here could not be told from the field's start
  const pending = computed(
    () =>
      suggestionLoading.value ||
      (initialTag !== null && startedWith.value === null && creationGroupsLoading.value),
  )
  // immediate: the groups may come from the cache, known before anything changes
  watch(
    startedWith,
    (id) => {
      selected.value = id
    },
    { immediate: true },
  )

  watch(
    () => suggestedCreationGroupResult.value?.suggestedCreationGroup?.id ?? null,
    (suggestion: number | null) => {
      if (suggest && suggestion !== null && selected.value === null) {
        selected.value = suggestion
      }
    },
    { immediate: true },
  )

  return { selected, options, selectedLabel, startedWith, pending }
}
