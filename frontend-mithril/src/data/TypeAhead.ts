// AI-GENERATED — not an architecture reference
import m from 'mithril'

/**
 * A question asked of what is typed into a field, once the typing rests (whether a user name is
 * free, the addresses that begin so). One question at a time: typed on while one is on its way,
 * the next goes out once it is answered, for what stands typed then; what was typed in between is
 * asked for no more, and an answer to what no longer stands typed is dropped. `ask` returns its failure as an answer (`null`, `[]`); one that throws leaves
 * no answer.
 */
export class TypeAhead<TInput, TAnswer> {
  #input?: TInput
  #answered?: TInput
  #lastAnswer?: TAnswer
  #timer?: ReturnType<typeof setTimeout>
  #resting = false
  #asking = false

  constructor(
    private readonly ask: (input: TInput) => Promise<TAnswer>,
    private readonly restMs = 300,
  ) {}

  /** What was typed last; none where there is nothing to ask. */
  get input() {
    return this.#input
  }

  /** Whether the answer to what stands typed is awaited, also while the typing has yet to rest. */
  get isAsking() {
    return this.#input !== undefined && this.#answered !== this.#input
  }

  /** The answer to what stands typed; none while it is awaited, nor where nothing is to ask. */
  get answer() {
    return this.isAsking || this.#input === undefined ? undefined : this.#lastAnswer
  }

  /** The last answer taken, kept while the next is awaited: a list does not flicker. */
  get lastAnswer() {
    return this.#lastAnswer
  }

  /** Takes what is typed now. Nothing to ask (`undefined`) forgets the last answer as well. */
  type(input?: TInput) {
    this.stop()
    this.#input = input
    if (input === undefined) {
      this.#lastAnswer = undefined
      return
    }
    this.#resting = true
    this.#timer = setTimeout(() => {
      this.#resting = false
      this.#askLatest()
    }, this.restMs)
  }

  stop() {
    clearTimeout(this.#timer)
    this.#resting = false
  }

  async #askLatest() {
    const input = this.#input
    // one at a time: the answer on its way asks for the latest when it comes
    if (this.#asking || input === undefined) {
      return
    }
    this.#asking = true
    let answer: TAnswer | undefined
    try {
      answer = await this.ask(input)
    } catch {
      answer = undefined
    }
    this.#asking = false
    if (this.#input === input) {
      this.#answered = input
      this.#lastAnswer = answer
      m.redraw()
    } else if (!this.#resting) {
      // typed on meanwhile, and that typing rested already: asked for now
      this.#askLatest()
    }
  }
}
