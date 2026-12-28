// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, expect, it, jest, mock } from 'bun:test'

mock.module('mithril', () => ({ default: { redraw: () => undefined } }))
const { TypeAhead } = await import('./TypeAhead')

// answered when the test says so
let answers: ((free: boolean) => void)[] = []
const ask = mock((_name: string) => new Promise<boolean>((resolve) => answers.push(resolve)))
const asked = () => ask.mock.calls.map(([name]) => name)
// the answer goes through promises, which no clock moves
const answered = async (index: number, free: boolean) => {
  answers[index](free)
  for (let turn = 0; turn < 5; turn++) {
    await Promise.resolve()
  }
}

beforeEach(() => {
  answers = []
  ask.mockClear()
  jest.useFakeTimers()
})
afterEach(() => {
  jest.useRealTimers()
})

it('asks once the typing rests', async () => {
  const check = new TypeAhead(ask)
  check.type('bib')
  jest.advanceTimersByTime(200)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  expect(asked()).toEqual(['bibi'])
  expect(check.isAsking).toBe(true)
  expect(check.answer).toBeUndefined()
  await answered(0, true)
  expect(check.isAsking).toBe(false)
  expect(check.answer).toBe(true)
})

it('asks one at a time, then for what stands typed, not for what was typed in between', async () => {
  const check = new TypeAhead(ask)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  check.type('peter')
  jest.advanceTimersByTime(300)
  check.type('bibiana')
  jest.advanceTimersByTime(300)
  expect(asked()).toEqual(['bibi'])
  await answered(0, true)
  expect(asked()).toEqual(['bibi', 'bibiana'])
  // the answer for bibi is none for what stands typed: dropped
  expect(check.answer).toBeUndefined()
  expect(check.lastAnswer).toBeUndefined()
  await answered(1, false)
  expect(check.answer).toBe(false)
  expect(check.lastAnswer).toBe(false)
})

it('waits for the typing to rest after an answer came while it went on', async () => {
  const check = new TypeAhead(ask)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  check.type('peter')
  await answered(0, true)
  expect(asked()).toEqual(['bibi'])
  jest.advanceTimersByTime(300)
  expect(asked()).toEqual(['bibi', 'peter'])
})

it('asks nothing without input, nor once it was stopped, and forgets the last answer', async () => {
  const check = new TypeAhead(ask)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  await answered(0, true)
  check.type()
  expect(check.lastAnswer).toBeUndefined()
  expect(check.isAsking).toBe(false)
  check.type('peter')
  check.stop()
  jest.advanceTimersByTime(1000)
  expect(asked()).toEqual(['bibi'])
})

it('has no answer where the question threw', async () => {
  const check = new TypeAhead(async (_name: string) => {
    throw new Error('offline')
  })
  check.type('bibi')
  jest.advanceTimersByTime(300)
  for (let turn = 0; turn < 5; turn++) {
    await Promise.resolve()
  }
  expect(check.isAsking).toBe(false)
  expect(check.answer).toBeUndefined()
})

it('asks again for a name typed anew after the field was emptied, and waits for its answer', async () => {
  const check = new TypeAhead(ask)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  await answered(0, true)
  check.type()
  check.type('bibi')
  expect(check.isAsking).toBe(true)
  expect(check.answer).toBeUndefined()
  jest.advanceTimersByTime(300)
  expect(asked()).toEqual(['bibi', 'bibi'])
  await answered(1, false)
  expect(check.answer).toBe(false)
})

it('does not ask again for what it has the answer to', async () => {
  const check = new TypeAhead(ask)
  check.type('bibi')
  jest.advanceTimersByTime(300)
  await answered(0, true)
  check.type('bibiana')
  check.type('bibi')
  expect(check.isAsking).toBe(false)
  expect(check.answer).toBe(true)
  jest.advanceTimersByTime(300)
  expect(asked()).toEqual(['bibi'])
})
