// AI-GENERATED — not an architecture reference
import m from 'mithril'
import type { Waitable } from '@/components/ui/Placeholder'

/**
 * Something awaited that is no question to the server (that is a `Resource`): a drawing, a
 * module loaded when first needed. What a `Placeholder` waits for. The newest run wins, and the
 * last value stays while a new run is on its way.
 */
export class Attempt<T> implements Waitable<T> {
  value?: T
  error?: Error
  #pending?: Promise<void>
  #run?: () => Promise<T>

  isLoading() {
    return this.#pending !== undefined
  }

  hasErrors() {
    return this.error !== undefined
  }

  start(run: () => Promise<T>) {
    this.#run = run
    const pending: Promise<void> = run().then(
      (value) => {
        if (this.#pending === pending) {
          this.value = value
          this.error = undefined
        }
      },
      (thrown: unknown) => {
        if (this.#pending === pending) {
          this.error = thrown instanceof Error ? thrown : new Error(String(thrown))
        }
      },
    )
    this.#pending = pending
    // not a `request`: nothing else redraws when it ends
    pending.finally(() => {
      if (this.#pending === pending) {
        this.#pending = undefined
        m.redraw()
      }
    })
    return pending
  }

  /** Runs the last run again. */
  retry() {
    return this.#run ? this.start(this.#run) : Promise.resolve()
  }
}
