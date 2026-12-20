// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it, jest } from 'bun:test'
import { repeatWhileVisible } from './timer'

// the tab, with its switch
const tab = Object.assign(new EventTarget(), { hidden: false })
globalThis.document = tab as unknown as Document
const show = (seen: boolean) => {
  tab.hidden = !seen
  tab.dispatchEvent(new Event('visibilitychange'))
}

describe('repeatWhileVisible', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('calls on its clock until stopped', () => {
    let calls = 0
    const stop = repeatWhileVisible(20, () => calls++)
    jest.advanceTimersByTime(70)
    stop()
    const atStop = calls
    expect(atStop).toBe(3)
    jest.advanceTimersByTime(50)
    expect(calls).toBe(atStop)
  })

  it('rests while the tab is hidden and calls at once when it is seen again', () => {
    let calls = 0
    const stop = repeatWhileVisible(20, () => calls++)
    show(false)
    jest.advanceTimersByTime(70)
    expect(calls).toBe(0)
    show(true)
    expect(calls).toBe(1)
    stop()
    show(true)
    expect(calls).toBe(1)
  })

  it('goes on with its clock after it is seen again', () => {
    let calls = 0
    const stop = repeatWhileVisible(20, () => calls++)
    show(false)
    show(true)
    jest.advanceTimersByTime(70)
    stop()
    expect(calls).toBeGreaterThanOrEqual(3)
  })

  it('stays stopped where the call at being seen again stops it', () => {
    let calls = 0
    const stop = repeatWhileVisible(20, () => {
      calls++
      stop()
    })
    show(false)
    show(true)
    expect(calls).toBe(1)
    jest.advanceTimersByTime(70)
    expect(calls).toBe(1)
  })
})
