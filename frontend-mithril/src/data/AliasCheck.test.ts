// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, expect, it, jest, mock } from 'bun:test'

// answered when the test says so
let answers: ((free: boolean) => void)[] = []
const request = mock(
  (_document: object, _variables: { username: string }) =>
    new Promise((resolve) => {
      answers.push((checkUsername) => resolve({ success: true, value: { checkUsername } }))
    }),
)
mock.module('@/graphql/client', () => ({ request }))
const { AliasCheck } = await import('./AliasCheck')

const names = () => request.mock.calls.map(([, { username }]) => username)
// the answer goes through promises, which no clock moves
const answered = async (index: number, free: boolean) => {
  answers[index](free)
  for (let turn = 0; turn < 5; turn++) {
    await Promise.resolve()
  }
}

beforeEach(() => {
  answers = []
  request.mockClear()
  jest.useFakeTimers()
})
afterEach(() => {
  jest.useRealTimers()
})

it('asks for the name once the typing rests', async () => {
  const check = new AliasCheck()
  check.ask('bib')
  jest.advanceTimersByTime(200)
  check.ask('bibi')
  jest.advanceTimersByTime(300)
  expect(names()).toEqual(['bibi'])
  expect(check.free).toBeUndefined()
  await answered(0, true)
  expect(check.free).toBe(true)
})

it('takes no answer for a name typed over meanwhile', async () => {
  const check = new AliasCheck()
  check.ask('bibi')
  jest.advanceTimersByTime(300)
  check.ask('peter')
  await answered(0, true)
  expect(check.free).toBeUndefined()
})

it('asks nothing without a name, nor once it was stopped', () => {
  const check = new AliasCheck()
  check.ask()
  check.ask('bibi')
  check.stop()
  jest.advanceTimersByTime(1000)
  expect(request).not.toHaveBeenCalled()
})
