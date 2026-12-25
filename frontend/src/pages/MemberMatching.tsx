// AI-GENERATED — not an architecture reference
import { BSpinner } from 'bootstrap-vue-next'
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useMemberMatching } from '@/composables/useMemberMatching'
import { MatchingMap } from '@/pages/MatchingMap'

const OpenedMatching = defineComponent({
  name: 'OpenedMatching',
  props: { gradidoID: { type: String, required: true } },
  setup(props) {
    const { t } = useI18n()
    const { viewed, refused } = useMemberMatching(props.gradidoID)

    return () => {
      if (viewed.value) {
        return <MatchingMap viewed={viewed.value} />
      }
      return refused.value ? (
        <p class='py-5 text-center' role='alert' data-test='member-matching-refused'>
          {t('matching.member.unavailable')}
        </p>
      ) : (
        <div class='py-5 text-center'>
          <BSpinner label={t('matching.member.loading')} />
        </div>
      )
    }
  },
})

/**
 * The matching of another member of this community, for an administrator to look at: the map the
 * wallet has, with the member's entries and their place in it (MatchingMap, `viewed`). Reached
 * from the member search of the admin interface.
 */
export const MemberMatching = defineComponent({
  name: 'MemberMatching',
  setup() {
    const route = useRoute()
    const gradidoID = computed(() => String(route.params.gradidoID))
    // Made anew for another member: nothing of the one before may stay in the page.
    return () => <OpenedMatching key={gradidoID.value} gradidoID={gradidoID.value} />
  },
})
