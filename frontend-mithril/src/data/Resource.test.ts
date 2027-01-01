// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import type { Result } from 'shared/browser'
import '../../test/browserStub'

// the answers the question gives, in the order they are asked for; each resolves when told to
let answers: ((value: unknown) => void)[] = []
const ask = mock(
  (_variables?: { of: string }) =>
    new Promise<Result<{ balance: number }>>((resolve) =>
      answers.push(resolve as (value: unknown) => void),
    ),
)
// the module's own facts reach for the server: not loaded here
mock.module('@/graphql/client', () => ({ request: () => undefined }))
mock.module('@/rest/client', () => ({ restClient: {}, restRequest: () => undefined }))

const { Resource } = await import('./Resource')
const { session, SessionStateType } = await import('@/data/Session')

const answer = (balance: number) => ({ success: true, value: { balance } })

beforeEach(() => {
  answers = []
  ask.mockClear()
  setSystemTime(new Date('2026-11-21T10:00:00Z'))
})

describe('Resource', () => {
  it('asks once for two readers and keeps the answer', async () => {
    const fact = new Resource(() => ask())
    const both = Promise.all([fact.ensureLoaded(), fact.ensureLoaded()])
    answers[0](answer(5))
    await both
    expect(ask).toHaveBeenCalledTimes(1)
    expect(fact.value).toEqual({ balance: 5 })
  })

  it('asks anew after a write, over a question on its way and right after an answer', async () => {
    const fact = new Resource(() => ask())
    const before = fact.ensureLoaded()
    const after = fact.askAnew()
    expect(ask).toHaveBeenCalledTimes(2)
    answers[1](answer(6))
    expect(await after).toBe(true)
    // the one that left before the write comes in late, and changes nothing
    answers[0](answer(5))
    await before
    expect(fact.value).toEqual({ balance: 6 })

    const overtaken = fact.askAnew()
    const newest = fact.askAnew()
    answers[2](answer(7))
    expect(await overtaken).toBe(false)
    expect(fact.value).toEqual({ balance: 6 })
    answers[3](answer(8))
    expect(await newest).toBe(true)

    const failed = fact.askAnew()
    answers[4]({ success: false, error: new Error('kaputt') })
    expect(await failed).toBe(false)
    expect(fact.value).toEqual({ balance: 8 })
  })

  it('asks again only once the answer is older than its limit, whatever was read', async () => {
    const fact = new Resource(() => ask(), { maxAge: 60_000 })
    const first = fact.ensureLoaded()
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:01:00Z'))
    expect(fact.value).toEqual({ balance: 5 })
    await fact.ensureLoaded()
    expect(ask).toHaveBeenCalledTimes(1)
    setSystemTime(new Date('2026-11-21T10:01:00.001Z'))
    const second = fact.ensureLoaded()
    // the last value stays on screen meanwhile
    expect(fact.value).toEqual({ balance: 5 })
    answers[1](answer(7))
    await second
    expect(fact.value).toEqual({ balance: 7 })
  })

  it('asks no new question while one is on its way, however current it is to be', async () => {
    const fact = new Resource(() => ask())
    const first = fact.ensureLoaded(undefined, 0)
    setSystemTime(new Date('2026-11-21T10:00:01Z'))
    const second = fact.ensureLoaded(undefined, 0)
    expect(second).toBe(first)
    expect(ask).toHaveBeenCalledTimes(1)
    expect(fact.isLoading()).toBe(true)
    answers[0](answer(1))
    await second
    expect(fact.value).toEqual({ balance: 1 })
    expect(fact.isLoading()).toBe(false)
  })

  it('keeps the value and says why where a question fails', async () => {
    const fact = new Resource(() => ask())
    const first = fact.ensureLoaded()
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:00:01Z'))
    const failed = fact.ensureLoaded(undefined, 0)
    answers[1]({ success: false, error: new Error('no network') })
    await failed
    expect(fact.value).toEqual({ balance: 5 })
    expect(fact.error?.message).toBe('no network')
  })

  // a struggling server is not asked again too soon: 2^(6+n) ms after n failures in a row
  it('waits longer after each failure in a row, counted from the last answer, at most its limit', async () => {
    const fact = new Resource(() => ask(), { maxAge: 300 })
    let now = new Date('2026-11-21T10:00:00Z').getTime()
    const fail = async () => {
      const failed = fact.ensureLoaded(undefined, 0)
      answers[ask.mock.calls.length - 1]({ success: false, error: new Error('no network') })
      await failed
    }
    // not asked within `waitMs` of the last answer, asked after it
    const failAfter = async (waitMs: number) => {
      const asked = ask.mock.calls.length
      setSystemTime(new Date(now + waitMs - 1))
      await fact.ensureLoaded(undefined, 0)
      expect(ask).toHaveBeenCalledTimes(asked)
      now += waitMs + 1
      setSystemTime(new Date(now))
      await fail()
      expect(ask).toHaveBeenCalledTimes(asked + 1)
    }
    await fail()
    expect(fact.getMinAgeMs()).toBe(128)
    await failAfter(128)
    expect(fact.getMinAgeMs()).toBe(256)
    await failAfter(256)
    expect(fact.getMinAgeMs()).toBe(300)
    // an answer ends the wait
    now += 301
    setSystemTime(new Date(now))
    const answered = fact.ensureLoaded(undefined, 0)
    answers[3](answer(5))
    await answered
    expect(fact.getMinAgeMs()).toBe(100)
  })

  // `request` throws for a mistake in the code, or a token the wallet cannot read
  it('hands on what the question throws, and asks again for the next reader after the wait', async () => {
    const fact = new Resource(() => ask())
    ask.mockImplementationOnce(() => Promise.reject(new Error('Invalid Login Response')))
    await expect(fact.ensureLoaded()).rejects.toThrow('Invalid Login Response')
    setSystemTime(new Date('2026-11-21T10:00:00.101Z'))
    const second = fact.ensureLoaded(undefined, 0)
    answers[0](answer(5))
    await second
    expect(fact.value).toEqual({ balance: 5 })
  })

  it('counts an answer of up to 100 ms as current', async () => {
    const fact = new Resource(() => ask())
    const first = fact.ensureLoaded(undefined, 0)
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:00:00.100Z'))
    await fact.ensureLoaded(undefined, 0)
    expect(ask).toHaveBeenCalledTimes(1)
    setSystemTime(new Date('2026-11-21T10:00:00.101Z'))
    fact.ensureLoaded(undefined, 0)
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('asks anew with other variables, and drops the answer to the last ones', async () => {
    const fact = new Resource((variables: { of: string }) => ask(variables))
    const first = fact.ensureLoaded({ of: 'a' })
    const second = fact.ensureLoaded({ of: 'b' })
    expect(ask).toHaveBeenCalledTimes(2)
    answers[0](answer(1))
    await first
    expect(fact.value).toBeUndefined()
    answers[1](answer(2))
    await second
    expect(fact.value).toEqual({ balance: 2 })
    expect(fact.isLoading()).toBe(false)
    // the same again counts as asked
    await fact.ensureLoaded({ of: 'b' })
    expect(ask).toHaveBeenCalledTimes(2)
    fact.ensureLoaded({ of: 'a' })
    expect(fact.value).toBeUndefined()
    expect(fact.isLoading()).toBe(true)
  })

  // the placeholder asks again without knowing the question
  it('says it failed until asked again, and asks again with the last variables', async () => {
    const fact = new Resource((variables: { of: string }) => ask(variables))
    const first = fact.ensureLoaded({ of: 'b' })
    answers[0]({ success: false, error: new Error('no network') })
    await first
    expect(fact.hasErrors()).toBe(true)
    // asked again only after the wait after a failure
    await fact.retry()
    expect(ask).toHaveBeenCalledTimes(1)
    setSystemTime(new Date('2026-11-21T10:00:00.129Z'))
    const again = fact.retry()
    expect(ask.mock.calls[1]).toEqual([{ of: 'b' }])
    // asking: no failure to show while the answer is on its way
    expect(fact.hasErrors()).toBe(false)
    answers[1](answer(2))
    await again
    expect(fact.hasErrors()).toBe(false)
    expect(fact.value).toEqual({ balance: 2 })
  })

  describe("none of the long-lived sign-in's business", () => {
    it("is not asked for while only that holds, and again once the hour's token is back", async () => {
      let state = SessionStateType.Full
      const sessionState = spyOn(session, 'getSessionStateType').mockImplementation(() => state)
      const fact = new Resource(() => ask(), { updatableInLiteMode: false })
      const first = fact.ensureLoaded()
      answers[0](answer(5))
      await first

      state = SessionStateType.Lite
      setSystemTime(new Date('2026-11-21T10:00:01Z'))
      await fact.ensureLoaded(undefined, 0)
      expect(ask).toHaveBeenCalledTimes(1)
      // what was kept stays, the page shows it hidden
      expect(fact.value).toEqual({ balance: 5 })

      state = SessionStateType.Full
      const second = fact.ensureLoaded(undefined, 0)
      expect(ask).toHaveBeenCalledTimes(2)
      answers[1](answer(7))
      await second
      expect(fact.value).toEqual({ balance: 7 })
      sessionState.mockRestore()
    })
  })
})
