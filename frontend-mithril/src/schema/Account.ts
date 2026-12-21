// AI-GENERATED — not an architecture reference
import { accountSettingsResultSchema, optInResultSchema } from 'shared/browser'
import * as v from 'valibot'
import { dateSchema } from './Contribution'

// The answers of the account's mutations that say more than that they ran (`booleanAnswer`).
export const confirmEmailChangeSchema = v.object({ confirmEmailChange: v.string() })
// the address the link was mailed to
const mailedToSchema = v.object({ email: v.string() })
export const requestEmailChangeSchema = v.object({ requestEmailChange: mailedToSchema })
export const resendEmailChangeSchema = v.object({ resendEmailChange: mailedToSchema })
/** The member's picture as JPEG in base64; none where they set none. */
export const avatarFullSchema = v.object({ avatarFull: v.nullable(v.string()) })
/** The token of the device's long-lived sign-in ("Angemeldet bleiben"). */
export const startLiteSessionSchema = v.object({
  startLiteSession: v.pipe(v.string(), v.nonEmpty()),
})

/** The answer of GET /api/opt-in/:code: a code that still sets a password. */
export { optInResultSchema as optInSchema }

const { pendingEmailChange, aliasStatus } = accountSettingsResultSchema.entries
/** The answer of GET /api/account-settings. */
export const accountSettingsSchema = v.object({
  ...accountSettingsResultSchema.entries,
  pendingEmailChange: v.nullable(
    v.object({ ...pendingEmailChange.wrapped.entries, resendAllowedAt: dateSchema }),
  ),
  aliasStatus: v.object({ ...aliasStatus.entries, nextChangeAt: v.nullable(dateSchema) }),
})
export type AccountSettings = v.InferOutput<typeof accountSettingsSchema>
