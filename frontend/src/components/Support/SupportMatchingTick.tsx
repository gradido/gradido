// AI-GENERATED — not an architecture reference
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import CONFIG from '@/config'
import { useWalletStore } from '@/store/useWalletStore'
import { mayFind } from '@/utils/matchingPosition'

/**
 * "The support may look at my matching": the tick at a support request, on the form and on the
 * member's own open requests. Only for a member who is on the map -- for anybody else there is
 * nothing to look at --, and wherever it is ticked, so that it can always be taken back.
 *
 * `held` while a tick is on its way to the server: the box stays where it is and keeps the
 * keyboard's focus, which a disabled one would drop.
 */
export const SupportMatchingTick = defineComponent({
  name: 'SupportMatchingTick',
  props: {
    id: { type: String, required: true },
    modelValue: { type: Boolean, required: true },
    held: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const { t } = useI18n()
    const store = useWalletStore()
    const offered = computed(() => Boolean(CONFIG.MATCHING_ACTIVE) && mayFind(store))

    return () =>
      offered.value || props.modelValue ? (
        <div class='form-check my-3'>
          <input
            id={props.id}
            class='form-check-input'
            type='checkbox'
            checked={props.modelValue}
            aria-disabled={props.held ? 'true' : undefined}
            data-test='support-matching'
            onClick={(event: MouseEvent) => {
              if (props.held) {
                event.preventDefault()
              }
            }}
            onChange={(event: Event) =>
              emit('update:modelValue', (event.target as HTMLInputElement).checked)
            }
          />
          <label class='form-check-label' for={props.id}>
            {t('support.matching.label')}
            <small class='d-block text-body-secondary'>{t('support.matching.hint')}</small>
          </label>
        </div>
      ) : null
  },
})
