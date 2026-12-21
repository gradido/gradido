// AI-GENERATED — not an architecture reference

import { checkUsername } from '@/graphql/alias'
import { request } from '@/graphql/client'
import { booleanAnswer } from '@/schema/Answer'

// how long typing rests before the server is asked
const CHECK_AFTER_MS = 300

/** Asks the server whether a user name is free, while the member types it. */
export class AliasCheck {
  #alias = ''
  #free?: boolean | null
  #timer?: ReturnType<typeof setTimeout>

  /** The name asked for last, '' where there was nothing to ask. */
  get alias() {
    return this.#alias
  }

  /**
   * The server's word on the name asked for last: free, taken, or null where it could not say.
   * None before its answer, nor where there is nothing to ask.
   */
  get free() {
    return this.#free
  }

  /** Whether the server's word on a name is awaited, also while the typing has yet to rest. */
  get isAsking() {
    return this.#alias !== '' && this.#free === undefined
  }

  /** Asks for `alias` once the typing rests. Without one there is nothing to ask. */
  ask(alias = '') {
    this.stop()
    this.#alias = alias
    this.#free = undefined
    if (alias) {
      this.#timer = setTimeout(async () => {
        const answer = await request(
          checkUsername,
          { username: alias },
          booleanAnswer('checkUsername'),
        )
        // the answer to the name that stands there now
        if (this.#alias === alias) {
          this.#free = answer.success ? answer.value.checkUsername : null
        }
      }, CHECK_AFTER_MS)
    }
  }

  stop() {
    clearTimeout(this.#timer)
  }
}
