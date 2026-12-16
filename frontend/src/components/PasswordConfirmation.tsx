// AI-GENERATED — not an architecture reference
import { useMutation } from '@vue/apollo-composable'
import { BButton, BModal, type ButtonVariant } from 'bootstrap-vue-next'
import { useForm } from 'vee-validate'
import { defineComponent, ref, watch, withModifiers } from 'vue'
import { useI18n } from 'vue-i18n'
import { InputPassword } from '@/components/Inputs/InputPassword'
import {
  currentPasswordWindow,
  passwordWindowOpen,
  settlePasswordWindow,
} from '@/composables/usePasswordConfirmation'
import { login } from '@/graphql/mutations'
import { useWalletStore } from '@/store/useWalletStore'

/**
 * "Bitte bestätige mit Deinem Passwort": the window that opens where the device's long-lived
 * sign-in ("Angemeldet bleiben") reaches no further (usePasswordConfirmation). The password signs
 * the member in again: the answer brings the session of the hour, which apolloProvider.js takes
 * as from any sign-in, and the question that asked goes again with it.
 */
export const PasswordConfirmation = defineComponent({
  name: 'PasswordConfirmation',
  setup() {
    const store = useWalletStore()
    const { t } = useI18n()
    // `confirmsPassword`: its answer renews the session of the member who asked, and is no sign-in
    // of whoever stands in the store when it comes (apolloProvider.js)
    const { mutate } = useMutation(login, { context: { anonymous: true, confirmsPassword: true } })
    const { handleSubmit, meta, resetForm } = useForm({ initialValues: { password: '' } })
    const refused = ref(false)
    const busy = ref(false)

    // every window that opens, also one that opens as the last one closes
    watch(
      () => (passwordWindowOpen.value ? currentPasswordWindow() : 0),
      (open) => {
        if (open) {
          resetForm()
          refused.value = false
          // a password still under way belongs to a window closed before (onSubmit)
          busy.value = false
        }
      },
    )

    // The window asks the member who was signed in when it opened. Signed out meanwhile -- in
    // another tab, say -- and somebody else signed in, it closes unanswered: their password must
    // not let the first member's question go (apolloProvider.js checks the same).
    watch(
      () => `${store.gradidoID}/${store.communityUuid}`,
      () => {
        if (passwordWindowOpen.value) {
          settlePasswordWindow(false)
        }
      },
    )

    const onSubmit = handleSubmit(async ({ password }) => {
      // The answer belongs to the window the password was sent in. Closed meanwhile and another
      // one open, it neither confirms nor refuses that one: the member has not answered it yet.
      const sentIn = currentPasswordWindow()
      const stillOpen = () => passwordWindowOpen.value && currentPasswordWindow() === sentIn
      busy.value = true
      try {
        await mutate({ email: store.email, password, project: store.project })
        if (stillOpen()) {
          settlePasswordWindow(true)
        }
      } catch {
        if (stillOpen()) {
          refused.value = true
        }
      } finally {
        if (stillOpen()) {
          busy.value = false
        }
      }
    })

    return () => (
      <BModal
        id='modalPasswordConfirmation'
        // `lazy`: closed, nothing of it is in the page -- its password field would stand beside
        // the one of the sign-in page, under the same id, for a password manager to fill
        lazy
        noHeaderClose
        noCloseOnBackdrop
        noFooter
        title={t('lite.confirm-title')}
        modelValue={passwordWindowOpen.value}
        onUpdate:modelValue={(open: boolean) => {
          if (!open) {
            settlePasswordWindow(false)
          }
        }}
      >
        <form onSubmit={withModifiers(onSubmit, ['prevent'])} data-test='password-confirmation'>
          <p>{t('lite.confirm-text')}</p>
          <InputPassword autocomplete='current-password' />
          {refused.value ? (
            <p class='text-danger' role='alert'>
              {t('lite.wrong-password')}
            </p>
          ) : null}
          <div class='d-flex justify-content-end gap-2 mt-3'>
            <BButton variant='secondary' onClick={() => settlePasswordWindow(false)}>
              {t('form.cancel')}
            </BButton>
            <BButton
              type='submit'
              variant={'gradido' as ButtonVariant}
              disabled={!meta.value.valid || busy.value}
            >
              {t('lite.confirm')}
            </BButton>
          </div>
        </form>
      </BModal>
    )
  },
})
