// AI-GENERATED — not an architecture reference
import type Anthropic from '@anthropic-ai/sdk'

interface Price {
  input: number
  cacheWrite: number
  cacheRead: number
  output: number
}

// US dollars per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing
// (02.01.2027). `cacheWrite` is the cache of five minutes, the only one this client writes.
const PRICES: Record<string, Price> = {
  'claude-fable-5-2': { input: 8, cacheWrite: 10, cacheRead: 0.2, output: 40 },
  'claude-fable-5-1': { input: 10, cacheWrite: 12.5, cacheRead: 0.25, output: 50 },
  'claude-fable-5': { input: 10, cacheWrite: 12.5, cacheRead: 1, output: 50 },
  'claude-opus-5-6': { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  'claude-opus-5-5': { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  'claude-opus-5': { input: 5, cacheWrite: 6.25, cacheRead: 0.5, output: 25 },
  'claude-opus-4-8': { input: 5, cacheWrite: 6.25, cacheRead: 0.5, output: 25 },
  'claude-sonnet-5-6': { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
  'claude-sonnet-5-5': { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
  'claude-sonnet-5': { input: 2, cacheWrite: 2.5, cacheRead: 0.2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
}
// Haiku 5.5 takes five times as much for every token of a prompt beyond this length.
const HAIKU_LONG_PROMPT_TOKENS = 100_000
const HAIKU_LONG_PROMPT_FACTOR = 5
// Fast mode takes twice as much for every token, with every model that has it.
const FAST_MODE_FACTOR = 2

type Answer = Pick<Anthropic.Message, 'model'> & {
  usage: Pick<
    Anthropic.Usage,
    'input_tokens' | 'cache_creation_input_tokens' | 'cache_read_input_tokens' | 'output_tokens'
  > & { speed?: 'standard' | 'fast' | null }
}

/**
 * What an answer cost, in US dollars, by the tokens it names and the list price of the model that
 * wrote it; null for a model without a price here -- an administrator types the version of a model,
 * so a newer one than this release knows is possible, and its price is not guessed.
 */
export function answerCost({ model, usage }: Answer): number | null {
  const price = PRICES[model]
  if (!price) {
    return null
  }
  const cacheWritten = usage.cache_creation_input_tokens ?? 0
  const cacheRead = usage.cache_read_input_tokens ?? 0
  const dollars =
    (usage.input_tokens * price.input +
      cacheWritten * price.cacheWrite +
      cacheRead * price.cacheRead +
      usage.output_tokens * price.output) /
    1_000_000
  const longPrompt =
    model === 'claude-haiku-5-5' &&
    usage.input_tokens + cacheWritten + cacheRead > HAIKU_LONG_PROMPT_TOKENS
  return (
    dollars *
    (longPrompt ? HAIKU_LONG_PROMPT_FACTOR : 1) *
    (usage.speed === 'fast' ? FAST_MODE_FACTOR : 1)
  )
}
