// AI-GENERATED — not an architecture reference
import { describe, expect, it, mock } from 'bun:test'

mock.module('mithril', () => ({ default: { redraw: () => undefined } }))
const { Attempt } = await import('./Attempt')

function held<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('an attempt', () => {
  it('keeps its last value while a new run is on its way', async () => {
    const attempt = new Attempt<string>()
    await attempt.start(async () => 'first')
    const second = held<string>()
    const running = attempt.start(() => second.promise)
    expect(attempt.isLoading()).toBe(true)
    expect(attempt.value).toBe('first')
    second.resolve('second')
    await running
    expect(attempt.value).toBe('second')
    expect(attempt.isLoading()).toBe(false)
  })

  it('takes the newest run only', async () => {
    const attempt = new Attempt<string>()
    const older = held<string>()
    const first = attempt.start(() => older.promise)
    const newer = attempt.start(async () => 'newer')
    await newer
    older.resolve('older')
    await first
    expect(attempt.value).toBe('newer')
  })

  it('holds a failure, and runs the last run again', async () => {
    const attempt = new Attempt<string>()
    let fails = true
    await attempt.start(async () => {
      if (fails) {
        throw new Error('no coin')
      }
      return 'card'
    })
    expect(attempt.hasErrors()).toBe(true)
    expect(attempt.error?.message).toBe('no coin')
    fails = false
    await attempt.retry()
    expect(attempt.hasErrors()).toBe(false)
    expect(attempt.value).toBe('card')
  })
})
