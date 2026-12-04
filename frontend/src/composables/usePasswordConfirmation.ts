// AI-GENERATED — not an architecture reference
import { ref } from 'vue'
import { hourRuns } from '@/routes/guards'

/**
 * What the server answers where the device's long-lived sign-in ("Angemeldet bleiben") leaves a
 * right to the password: sending Gradido, GDT, a new address or password, the admin interface
 * (backend/src/auth/LiteSession.ts). ⛔ One half of a contract with the backend, which cannot be
 * imported here: pinned on this side by usePasswordConfirmation.spec.js.
 */
export const PASSWORD_CONFIRMATION_REQUIRED = '403.14 - Password confirmation required'

/** Whether the window "Bitte bestätige mit Deinem Passwort" is open (PasswordConfirmation). */
export const passwordWindowOpen = ref(false)

let pending: Promise<boolean> | null = null
let settle: ((confirmed: boolean) => void) | null = null

/**
 * Opens the window and resolves true once the member has signed in with their password again --
 * the session of the hour runs anew --, false where they closed it. Questions that ask at the
 * same time share the one window and its answer.
 */
export const confirmPassword = (): Promise<boolean> => {
  pending ??= new Promise((resolve) => {
    settle = resolve
    passwordWindowOpen.value = true
  })
  return pending
}

/** Closes the window with the member's answer. Only the window calls it. */
export const settlePasswordWindow = (confirmed: boolean) => {
  passwordWindowOpen.value = false
  pending = null
  settle?.(confirmed)
  settle = null
}

/**
 * Whether the session of the hour runs, after asking for the password where only the long-lived
 * sign-in does: for what the wallet itself hands on, the token for the admin interface.
 */
export const hourOrPassword = async (state: Parameters<typeof hourRuns>[0]): Promise<boolean> =>
  hourRuns(state) || confirmPassword()
