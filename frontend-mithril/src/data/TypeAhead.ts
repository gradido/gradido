// AI-GENERATED — not an architecture reference
import m from 'mithril'

// how long the typing rests before it is asked about
const REST_MS = 300

/**
 * A question asked of what is typed into a field, once the typing rests (whether a user name is
 * free, the addresses that begin so). One question at a time: typed on while one is on its way,
 * the next goes out once it is answered, for what stands typed then; what was typed in between is
 * asked for no more, and an answer to what no longer stands typed is dropped. `ask` returns its
 * failure as an answer (`null`, `[]`); one that throws leaves no answer.
 */
export class TypeAhead<TInput, TAnswer> {
  #input?: TInput
  // an answer with what it answers: one without the other would pass for the answer to a retyped input
  #answered?: { input: TInput; answer?: TAnswer }
  // set while the typing has yet to rest
  #timer?: ReturnType<typeof setTimeout>
  #asking = false

  constructor(private readonly ask: (input: TInput) => Promise<TAnswer>) {}

  /** What was typed last; none where there is nothing to ask. */
  get input() {
    return this.#input
  }

  /** Whether the answer to what stands typed is awaited, also while the typing has yet to rest. */
  get isAsking() {
    return this.#input !== undefined && this.#answered?.input !== this.#input
  }

  /** The answer to what stands typed; none while it is awaited, nor where nothing is to ask. */
  get answer() {
    return this.isAsking ? undefined : this.#answered?.answer
  }

  /** The last answer taken, kept while the next is awaited: a list does not flicker. */
  get lastAnswer() {
    return this.#answered?.answer
  }

  /** Takes what is typed now. Nothing to ask (`undefined`) forgets the last answer as well. */
  type(input?: TInput) {
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#input = input
    if (input === undefined) {
      this.#answered = undefined
      return
    }
    // answered already: nothing to ask again
    if (!this.isAsking) {
      return
    }
    this.#timer = setTimeout(() => {
      this.#timer = undefined
      this.#askLatest()
    }, REST_MS)
  }

  /** Asks nothing more, and forgets. */
  stop() {
    this.type(undefined)
  }

  async #askLatest() {
    // one at a time: the question on its way asks for the latest when it is answered
    if (this.#asking) {
      return
    }
    this.#asking = true
    while (this.#timer === undefined && this.#input !== undefined && this.isAsking) {
      const input = this.#input
      let answer: TAnswer | undefined
      try {
        answer = await this.ask(input)
      } catch {
        answer = undefined
      }
      if (this.#input === input) {
        this.#answered = { input, answer }
      }
    }
    this.#asking = false
    m.redraw()
  }
}
