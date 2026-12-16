// AI-GENERATED — not an architecture reference
import { useMutation } from '@vue/apollo-composable'
import { BBadge, BCol, BRow, type ColorVariant } from 'bootstrap-vue-next'
import { computed, defineComponent, onUnmounted, type PropType, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppToast } from '@/composables/useToast'
import { updateUserInfos } from '@/graphql/mutations'
import { hourRuns } from '@/routes/guards'
import { useWalletStore } from '@/store/useWalletStore'
import IBiEye from '~icons/bi/eye'
import IBiEyeSlash from '~icons/bi/eye-slash'
import IBiLayers from '~icons/bi/layers'
import classes from './GdtAmount.module.scss'

export const GdtAmount = defineComponent({
  name: 'GdtAmount',
  props: {
    // null: the GDT server could not be asked -- said so, where 0 is an amount
    gdtBalance: { type: [Number, null] as PropType<number | null>, required: true },
    badgeShow: { type: Boolean, default: true },
    showStatus: { type: Boolean, default: false },
  },
  setup(props) {
    const store = useWalletStore()
    const { mutate } = useMutation(updateUserInfos)
    const { t, n } = useI18n()
    const { toastError } = useAppToast()

    const hideAmount = computed(() => store.hideAmountGDT)

    // Whether the session of the hour runs, in step with the clock. On the device's long-lived
    // sign-in nobody is shown GDT (backend LITE_RIGHTS), also not an amount asked for in the hour
    // and still on screen: it goes when the hour ends. hourRuns asks Date.now(), which redraws
    // nothing, so a timer asks again at the hour's end; a new token sets it anew.
    const hourOn = ref(hourRuns(store))
    let hourEnds: ReturnType<typeof setTimeout> | undefined
    const followHour = () => {
      clearTimeout(hourEnds)
      hourOn.value = hourRuns(store)
      if (hourOn.value) {
        // hourRuns ends five seconds early; asked a moment after that
        hourEnds = setTimeout(followHour, Number(store.tokenTime) * 1000 - 5000 - Date.now() + 100)
      }
    }
    watch(() => [store.token, store.tokenTime], followHour, { immediate: true })
    onUnmounted(() => clearTimeout(hourEnds))

    const updateHideAmountGDT = async () => {
      // ⛔ Read ONCE, before the waiting. `hideAmount` is a computed on the store, so asking it
      // again after the await asks a different question: two quick clicks -- the very thing this
      // switch invites -- both read "visible" and both send "hide", and then the two commits run
      // in turn and land on visible again. The server holds hidden, the device shows the number,
      // and nothing says so until the next login. One value, used for both halves. (27.08.2026)
      const hidden = !hideAmount.value
      try {
        await mutate({
          hideAmountGDT: hidden,
        })

        store.setHideAmountGDT(hidden)
        // ⛔ No toast either way. Hiding or showing the balance is a switch whose whole result
        // is on screen the moment it lands -- the number is there or it is not -- so a message
        // saying so afterwards only repeats what the eye has already seen. Switched quickly back
        // and forth they piled up on top of each other. (Bernd, 27.08.2026)
        //
        // ⚠️ The failure still speaks, and the reason is the opposite of what stood here at
        // first: `store.setHideAmountGDT` above sits INSIDE the try, after the awaited mutation, so a
        // rejected save never reaches it and nothing changes on this device. The click simply
        // does nothing -- and a control that does nothing, silently, is the one case the eye
        // cannot report. That is what `toastError` is for.
      } catch (error) {
        toastError((error as Error).message)
      }
    }

    return () => (
      <div class={['gdt-amount mt-3 mt-lg-0', classes['gdt-amount']]}>
        <div class='text-center'>
          {props.badgeShow ? (
            <BBadge
              class={[
                'position-absolute mt--2 px-3 zindex1',
                props.showStatus ? 'bg-gradido-gradient' : 'bg-gradido-muted',
              ]}
              variant={'' as ColorVariant}
            >
              {t('GDT')}
            </BBadge>
          ) : null}
        </div>
        <div
          class={[
            'wallet-amount bg-white app-box-shadow gradido-border-radius p-4',
            props.showStatus ? 'gradido-global-border-color-accent' : 'border-light opacity-05',
          ]}
        >
          <BRow>
            <BCol class='h4'>{t('gdt.gdtKonto')}</BCol>
          </BRow>
          <BRow>
            <BCol cols='9'>
              <IBiLayers class='me-3 gradido-global-border-color-accent d-none d-lg-inline' />
              {/* On the device's long-lived sign-in the server shows no GDT ("Angemeldet
                  bleiben", backend LITE_RIGHTS): hidden, not "not reachable". */}
              {hideAmount.value || !hourOn.value ? (
                <span class='fw-bold gradido-global-color-accent'>{t('asterisks')}</span>
              ) : props.gdtBalance === null ? (
                <span class='text-muted'>{t('gdt.not-reachable')}</span>
              ) : (
                <span class='fw-bold gradido-global-color-accent'>
                  {n(props.gdtBalance, 'decimal')} {t('GDT')}
                </span>
              )}
            </BCol>
            <BCol cols='3' class='border-start border-dark'>
              {/* ⛔ The button carries its own name and its own state. It is an icon and
                  nothing else -- no text, no title, no label -- so before this it announced as
                  a bare "button", and the balance it switches is a plain conditional pair
                  outside any live region. The success toast was the only thing a screen reader
                  ever heard here, and removing it laid that bare rather than causing it.
                  `aria-pressed` is what makes the result audible: the label names the action
                  and stays put, the state says whether it is on. (27.08.2026) */}
              <button
                class='transparent-button'
                aria-label={t('settings.hide-amount', { currency: t('GDT') })}
                aria-pressed={hideAmount.value ?? undefined}
                data-test='toggle-hide-amount-gdt'
                onClick={(event: MouseEvent) => {
                  // inside the card's link: the switch is not a way to the page
                  event.preventDefault()
                  updateHideAmountGDT()
                }}
              >
                {hideAmount.value ? (
                  <IBiEyeSlash class='me-3 gradido-global-border-color-accent pointer hover-icon eye-icon' />
                ) : (
                  <IBiEye class='me-3 gradido-global-border-color-accent pointer hover-icon eye-icon' />
                )}
              </button>
            </BCol>
          </BRow>
        </div>
      </div>
    )
  },
})
