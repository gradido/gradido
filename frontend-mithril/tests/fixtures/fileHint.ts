// AI-GENERATED — not an architecture reference
import { expect, type Locator, type Page } from '@playwright/test'

/** "Datei" behind the paperclip of `form`, which opens the hint to SwissTransfer. */
export const openFileHint = async (form: Locator) => {
  await form.getByTestId('chat-compose-attach').click()
  await form.getByTestId('chat-compose-file').click()
}

/**
 * Closes the hint to SwissTransfer opened in `form`: once it is all there and has the focus, and
 * until the focus is back on the paperclip. Closed while it still opens, the old wallet's window draws
 * the focus to itself once more, and what is typed then lands beside the field.
 */
export const closeFileHint = async (page: Page, form: Locator) => {
  // the old wallet keeps a closed hint in the page
  const hint = page.getByTestId('chat-compose-file-hint').filter({ visible: true })
  await expect(hint).toBeFocused()
  await hint.getByTestId('chat-compose-file-close').click()
  await expect(form.getByTestId('chat-compose-attach')).toBeFocused()
}
