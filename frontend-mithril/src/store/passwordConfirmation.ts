// AI-GENERATED — not an architecture reference
import m from 'mithril'

/**
 * The question for the member's password, where the device's long-lived sign-in ("Angemeldet
 * bleiben") reaches no further: one window (`PasswordConfirmation`), whoever asks.
 */
class PasswordConfirmationRequest {
  // whoever waits for the answer of the one window
  #waiting: ((confirmed: boolean) => void)[] = []

  /** Whether the member is asked right now. */
  isOpen() {
    return this.#waiting.length > 0
  }

  /** Asks, and says whether the session of the hour runs after it. */
  ask() {
    return new Promise<boolean>((resolve) => {
      this.#waiting.push(resolve)
      m.redraw()
    })
  }

  /** Closes the window with the member's answer. */
  settle(confirmed: boolean) {
    for (const answer of this.#waiting) {
      answer(confirmed)
    }
    this.#waiting = []
  }
}

export const passwordConfirmation = new PasswordConfirmationRequest()
