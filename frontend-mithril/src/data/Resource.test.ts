// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, mock, setSystemTime, spyOn } from 'bun:test'
import type { Result } from 'shared/browser'
import '../../test/browserStub'
import { BIBI, tokenOf } from '../../test/member'

// the answers the question gives, in the order they are asked for; each resolves when told to
let answers: ((value: unknown) => void)[] = []
const ask = mock(
  (_variables: Record<string, unknown>) =>
    new Promise<Result<{ balance: number }>>((resolve) =>
      answers.push(resolve as (value: unknown) => void),
    ),
)
// the module's own facts reach for the server: not loaded here
mock.module('@/graphql/client', () => ({ request: () => undefined }))
mock.module('@/rest/client', () => ({ rest: {}, restRequest: () => undefined }))

const { Resource } = await import('./Resource')
const { session } = await import('@/data/Session')

const answer = (balance: number) => ({ success: true, value: { balance } })

beforeEach(() => {
  answers = []
  ask.mockClear()
  setSystemTime(new Date('2026-11-21T10:00:00Z'))
})

describe('Resource', () => {
  it('asks once for two readers and keeps the answer', async () => {
    const fact = new Resource(ask)
    const both = Promise.all([fact.ensureLoaded(), fact.ensureLoaded()])
    answers[0](answer(5))
    await both
    expect(ask).toHaveBeenCalledTimes(1)
    expect(fact.value).toEqual({ balance: 5 })
  })

  it('asks again only once the answer is older than its limit, whatever was read', async () => {
    const fact = new Resource(ask, { maxAge: 60_000 })
    const first = fact.ensureLoaded()
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:00:59Z'))
    expect(fact.value).toEqual({ balance: 5 })
    await fact.ensureLoaded()
    expect(ask).toHaveBeenCalledTimes(1)
    setSystemTime(new Date('2026-11-21T10:01:00Z'))
    const second = fact.ensureLoaded()
    // the last value stays on screen meanwhile
    expect(fact.value).toEqual({ balance: 5 })
    answers[1](answer(7))
    await second
    expect(fact.value).toEqual({ balance: 7 })
  })

  it('takes the newest answer and drops an older one that arrives late', async () => {
    const fact = new Resource(ask)
    const older = fact.ensureLoaded(0)
    setSystemTime(new Date('2026-11-21T10:00:01Z'))
    const newer = fact.ensureLoaded(0)
    answers[1](answer(2))
    await newer
    answers[0](answer(1))
    await older
    expect(fact.value).toEqual({ balance: 2 })
  })

  it('keeps the value and says why where a question fails', async () => {
    const fact = new Resource(ask)
    const first = fact.ensureLoaded()
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:00:01Z'))
    const failed = fact.ensureLoaded(0)
    answers[1]({ success: false, error: new Error('no network') })
    await failed
    expect(fact.value).toEqual({ balance: 5 })
    expect(fact.error?.message).toBe('no network')
    // a failed question does not count as an answer
    fact.ensureLoaded()
    expect(ask).toHaveBeenCalledTimes(3)
  })

  // `request` throws for a mistake in the code, or a token the wallet cannot read
  it('hands on what the question throws, and asks again for the next reader', async () => {
    const fact = new Resource(ask)
    ask.mockImplementationOnce(() => Promise.reject(new Error('Invalid Login Response')))
    await expect(fact.ensureLoaded()).rejects.toThrow('Invalid Login Response')
    const second = fact.ensureLoaded()
    answers[0](answer(5))
    await second
    expect(fact.value).toEqual({ balance: 5 })
  })

  it('counts a question of the last 100 ms as current', async () => {
    const fact = new Resource(ask)
    const first = fact.ensureLoaded(0)
    answers[0](answer(5))
    await first
    setSystemTime(new Date('2026-11-21T10:00:00.099Z'))
    await fact.ensureLoaded(0)
    expect(ask).toHaveBeenCalledTimes(1)
    setSystemTime(new Date('2026-11-21T10:00:00.100Z'))
    fact.ensureLoaded(0)
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('asks anew with other variables, and drops the answer to the last ones', async () => {
    const fact = new Resource(ask)
    const first = fact.ensureLoaded(undefined, { of: 'a' })
    const second = fact.ensureLoaded(undefined, { of: 'b' })
    expect(ask).toHaveBeenCalledTimes(2)
    answers[0](answer(1))
    await first
    expect(fact.value).toBeUndefined()
    answers[1](answer(2))
    await second
    expect(fact.value).toEqual({ balance: 2 })
    expect(fact.isLoading).toBe(false)
    // the same again counts as asked
    await fact.ensureLoaded(undefined, { of: 'b' })
    expect(ask).toHaveBeenCalledTimes(2)
    fact.ensureLoaded(undefined, { of: 'a' })
    expect(fact.value).toBeUndefined()
    expect(fact.isLoading).toBe(true)
  })

  // the placeholder asks again without knowing the question
  it('says it failed until asked again, and asks again with the last variables', async () => {
    const fact = new Resource(ask)
    const first = fact.ensureLoaded(undefined, { of: 'b' })
    answers[0]({ success: false, error: new Error('no network') })
    await first
    expect(fact.failed).toBe(true)
    const again = fact.retry()
    expect(ask.mock.calls[1]).toEqual([{ of: 'b' }])
    // asking: no failure to show while the answer is on its way
    expect(fact.failed).toBe(false)
    answers[1](answer(2))
    await again
    expect(fact.failed).toBe(false)
    expect(fact.value).toEqual({ balance: 2 })
  })

  describe("none of the long-lived sign-in's business", () => {
    it("is not asked for while only that holds, and anew once the hour's token is back", async () => {
      let hourToken = true
      const valid = spyOn(session, 'isTokenValid').mockImplementation(() => hourToken)
      const fact = new Resource(ask, { updatableInLiteMode: false })
      const first = fact.ensureLoaded()
      answers[0](answer(5))
      await first

      hourToken = false
      await fact.ensureLoaded(0)
      expect(ask).toHaveBeenCalledTimes(1)
      // what was kept stays, the page shows it hidden
      expect(fact.value).toEqual({ balance: 5 })

      // the hour's token is back on the page open: asked at once, however young the last answer
      hourToken = true
      session.updateToken(tokenOf(BIBI))
      expect(ask).toHaveBeenCalledTimes(2)
      answers[1](answer(7))
      await fact.ensureLoaded()
      expect(fact.value).toEqual({ balance: 7 })
      valid.mockRestore()
    })

    it('is asked as ever where nothing was held back', async () => {
      const valid = spyOn(session, 'isTokenValid').mockImplementation(() => true)
      const fact = new Resource(ask, { updatableInLiteMode: false })
      const first = fact.ensureLoaded()
      answers[0](answer(5))
      await first
      session.updateToken(tokenOf(BIBI))
      expect(ask).toHaveBeenCalledTimes(1)
      valid.mockRestore()
    })
  })
})
