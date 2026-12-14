// AI-GENERATED — not an architecture reference
import * as v from 'valibot'

// The answers of the account's mutations that say more than that they ran (`booleanAnswer`).
export const confirmEmailChangeSchema = v.object({ confirmEmailChange: v.string() })
/** The token of the device's long-lived sign-in ("Angemeldet bleiben"). */
export const startLiteSessionSchema = v.object({
  startLiteSession: v.pipe(v.string(), v.nonEmpty()),
})
