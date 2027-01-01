// AI-GENERATED — not an architecture reference
import { CONFIRMATION_GRACE_PERIOD_HOURS } from 'shared'

/** The moment an account created at `accountCreatedAt` loses its unconfirmed grace. */
export const confirmationDeadline = (accountCreatedAt: Date): Date => {
  return new Date(
    new Date(accountCreatedAt).getTime() + CONFIRMATION_GRACE_PERIOD_HOURS * 60 * 60 * 1000,
  )
}

export const isConfirmationOverdue = (accountCreatedAt: Date, now: Date = new Date()): boolean => {
  return now.getTime() > confirmationDeadline(accountCreatedAt).getTime()
}
