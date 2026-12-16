// AI-GENERATED — not an architecture reference

import * as v from 'valibot'

// Elysia hands a form over as it was sent: whatever fields, whatever is in them.
const text = v.pipe(v.string(), v.maxLength(255))
const password = v.pipe(v.string(), v.maxLength(1024))

export const loginFormSchema = v.object({ email: text, password, csrf: v.string() })

export const logoutFormSchema = v.object({ csrf: v.string() })

export const registerFormSchema = v.object({
  firstName: text,
  lastName: text,
  email: text,
  // a checkbox that is not ticked is not sent at all
  agree: v.optional(v.string()),
  csrf: v.string(),
})

export const forgotPasswordFormSchema = v.object({ email: text, csrf: v.string() })

export const setPasswordFormSchema = v.object({ password, repeat: password, csrf: v.string() })
