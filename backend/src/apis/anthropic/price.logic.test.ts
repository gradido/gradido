// AI-GENERATED — not an architecture reference
import { answerCost } from './price.logic'

const usage = (more = {}) => ({
  input_tokens: 0,
  cache_creation_input_tokens: null,
  cache_read_input_tokens: null,
  output_tokens: 0,
  ...more,
})

describe('answerCost', () => {
  it('adds up every kind of token at its own price', () => {
    // 80,000 tokens read for the first time, a request of 1,000, a letter of 2,500
    expect(
      answerCost({
        model: 'claude-opus-5-6',
        usage: usage({
          input_tokens: 1_000,
          cache_creation_input_tokens: 80_000,
          output_tokens: 2_500,
        }),
      }),
    ).toBeCloseTo(0.004 + 0.4 + 0.05, 10)
  })

  it('takes little for what stands in the cache', () => {
    expect(
      answerCost({
        model: 'claude-opus-5-6',
        usage: usage({ cache_read_input_tokens: 80_000 }),
      }),
    ).toBeCloseTo(0.016, 10)
  })

  it('doubles the price of fast mode, and only where the answer says it was used', () => {
    const answer = { model: 'claude-opus-5-5', usage: usage({ output_tokens: 1_000_000 }) }
    expect(answerCost(answer)).toBe(20)
    expect(answerCost({ ...answer, usage: { ...answer.usage, speed: 'fast' } })).toBe(40)
    expect(answerCost({ ...answer, usage: { ...answer.usage, speed: 'standard' } })).toBe(20)
  })

  it('takes the price of a long prompt from Haiku 5.5 beyond 100,000 tokens, cached ones counted', () => {
    const haiku = (cached: number) =>
      answerCost({
        model: 'claude-haiku-5-5',
        usage: usage({
          input_tokens: 1_000,
          cache_read_input_tokens: cached,
          output_tokens: 1_000_000,
        }),
      })
    expect(haiku(99_000)).toBeCloseTo(0.5, 2)
    expect(haiku(99_001)).toBeCloseTo(2.5, 1)
  })

  it('guesses no price for a model it does not know', () => {
    expect(answerCost({ model: 'claude-opus-9', usage: usage({ output_tokens: 5 }) })).toBeNull()
  })
})
