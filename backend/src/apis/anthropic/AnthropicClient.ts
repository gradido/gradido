// AI-GENERATED — not an architecture reference
import Anthropic from '@anthropic-ai/sdk'
import { getLogger } from 'log4js'
import { DomainError, Result } from 'shared'
import { CONFIG } from '@/config'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import type { CreaBatchInput } from '@/graphql/input/CreaBatchInput'
import type { CreaContributionInput } from '@/graphql/input/CreaContributionInput'
import type { CreaBatchEvaluation } from '@/graphql/model/CreaBatchEvaluation'
import type { CreaEvaluation } from '@/graphql/model/CreaEvaluation'
import type { CreaRewriteResult } from '@/graphql/model/CreaRewriteResult'
import type { CreaChatTurn } from './crea/chatThreads'
import {
  buildSalutation,
  defaultSalutationFor,
  resolveEnteredGdd,
  resolveEnteredHours,
  SALUTATION_PLACEHOLDER,
  SALUTATION_UNCERTAIN_FLAG,
  SIGNATURE_PLACEHOLDER,
} from './crea/deterministics'
import {
  buildFirstCreationUserMessage,
  checkFirstCreationAnswer,
  FIRST_CREATION_SCHEMA,
  FIRST_CREATION_TIMEOUT_MS,
  type FirstCreationAnswer,
  type FirstCreationModelEntry,
} from './crea/firstCreation'
import { memberRemarkSection } from './crea/memberRemark'
import { CREA_BATCH_SCHEMA, CREA_OUTPUT_SCHEMA, CREA_REWRITE_SCHEMA } from './crea/outputSchema'
import { applyCreaDeterministics } from './crea/postprocess'
import { buildCreaSystemPrompt, moderatorDecisionLabel } from './crea/ruleset'
import { type CreaEffort, resolveCreaModelParams } from './crea/settings'
import {
  KEYING_INSTRUCTION,
  KEYING_SCHEMA,
  type KeyableEntry,
  type KeyingAnswer,
  type KeyingAnswerRecord,
  keyingUserMessage,
  vocabularyAppendix,
} from './matching/instruction'
import { answerCost } from './price.logic'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.apis.anthropic.AnthropicClient`)

// Fast mode runs the same model with faster output at premium pricing. It rides the
// beta messages endpoint and is only available on some models (Opus tier), so a
// request naming an unsupported model is rejected. Rather than pin a model list in
// code - the admin model field is deliberately free text so new models work without a
// release - we ask for fast mode and fall back to a normal call when the API says no.
const FAST_MODE_BETA = 'fast-mode-2026-02-01'

/**
 * The model that keys matching entries, named here rather than taken from the
 * settings - and both halves of that are decisions rather than shortcuts.
 *
 * Haiku, because keying is a mechanical job on one short sentence. This one was measured
 * against its predecessor, Claude Haiku 4.5, over 588 searches whose two halves arrive
 * months apart (GMS-234). On the words alone it finds a partner for 95 % of them instead of
 * 86 %; read the way the GMS reads them, through its merges and pointers, for 98 % instead
 * of 95 %, and the right one stands first for 80 % instead of 66 %.
 *
 * Keying 735 entries costs 0.41 $ instead of 1.95 $. It gives an entry ten or eleven words
 * where the old model gave six or seven, though, and that has two consequences in the GMS:
 * every word of a newly keyed entry is checked there by a larger model, so keying many
 * entries again costs far more there than here, and entries that have little to do with
 * each other touch more often. The levels of brightness are set for that
 * (`LEVEL_THRESHOLDS` in the GMS).
 *
 * Not the model an admin picks for Crea, and that is the important half. Crea's
 * output is a text for one human to read, so a different model there means different
 * wording and that is the community's business. The output here is a shared
 * vocabulary: two communities on two models would coin two words for one thing, and
 * their members would stop finding each other. One model for everyone.
 *
 * A community that updates later is no harm meanwhile: entries keyed by the two models find
 * each other at least as well as two entries of the old one did (472 of 512 searches across
 * the two, 437 before), though some glow less brightly until both are keyed anew. That is
 * measured for these two models and says nothing about others.
 *
 * ⚠️ The model and the two settings below are part of what `KEYING_INSTRUCTION_VERSION`
 * names. Change one of them and raise the version, or the old entries keep the words of the
 * old model.
 */
const KEYING_MODEL = 'claude-haiku-5-5'

/**
 * No thinking, at the lowest effort. Both are said out loud: left out, this model thinks,
 * at medium effort.
 *
 * Measured, not saved on (GMS-234): thinking at low or medium effort found no more partners,
 * brought more wrong ones along - 16 to 17 matches per search instead of 13 -, and cost more.
 */
const KEYING_THINKING = { type: 'disabled' } as const
const KEYING_EFFORT = 'low'

/**
 * The cap on one answer - the number the measurements used, with ten entries in a call
 * and with one. A single entry's answer needs a fraction of it, and only what is
 * produced is billed.
 */
const KEYING_MAX_TOKENS = 8000

/**
 * Crea's answer was cut off at max_tokens. It gets its own class so a caller can tell
 * the moderator the one thing that helps — paste less at a time — instead of passing on
 * the message below, which is written in a language the backend did not get to choose.
 *
 * The two token counts are kept as fields rather than folded into a string: the message
 * is for the log, the numbers are what a caller would act on if it ever wants to raise
 * the limit instead of asking the moderator to paste less.
 */
/**
 * Why the first creation got no usable answer from the model: the deadline passed, or the
 * API/answer failed. The interaction records the reason on the process row (review quota).
 */
export class FirstCreationModelFailure extends DomainError {
  constructor(
    public readonly reason: 'MODEL_TIMEOUT' | 'MODEL_ERROR',
    public readonly cause: unknown,
  ) {
    super(`FIRST_CREATION_${reason}`)
  }
}

export class CreaTruncatedError extends DomainError {
  constructor(
    public readonly maxTokens: number,
    public readonly outputTokens: number,
  ) {
    super(`crea output truncated at max_tokens=${maxTokens} (output=${outputTokens})`)
  }
}

/**
 * True when the API refused specifically because of fast mode: either the model does
 * not support it (400 naming speed/fast) or the separate fast-mode rate limit is
 * exhausted (429). Any other error is a real failure and must not trigger a silent
 * retry - that would hide the cause and pay for a second call.
 */
function isFastModeRejection(error: unknown): boolean {
  if (error instanceof Anthropic.RateLimitError) {
    return true
  }
  if (!(error instanceof Anthropic.BadRequestError)) {
    return false
  }
  const message = String(error.message).toLowerCase()
  return message.includes('speed') || message.includes('fast')
}

// TODO: use i18n for prompts in the future so the ai didn't need to translate by non-german moderators which can maybe reduce the accuracy

/**
 * Why fast mode was refused, as a code the admin renders in its own language. Never
 * claim a cause we have not checked: fast mode has its own rate limit, so a 429 means
 * "busy right now" rather than "this model cannot do it". Guessing "not available for
 * this model" would send an admin off changing the model to fix something the model is
 * not responsible for.
 */
function fastModeRefusalCode(error: unknown): 'rate_limited' | 'refused' {
  return error instanceof Anthropic.RateLimitError ? 'rate_limited' : 'refused'
}

/**
 * Singleton client for the Anthropic (Claude) API, used by the Crea moderation
 * assistant — both when judging a single contribution and in CreaChat. Stays
 * disabled unless the API is active and a key is configured.
 */
export class AnthropicClient {
  private static instance: AnthropicClient

  private anthropic: Anthropic

  private constructor() {
    this.anthropic = new Anthropic({ apiKey: CONFIG.ANTHROPIC_API_KEY })
  }

  public static getInstance(): AnthropicClient | undefined {
    if (!CONFIG.ANTHROPIC_ACTIVE || !CONFIG.ANTHROPIC_API_KEY) {
      logger.info('anthropic is disabled via config...')
      return
    }
    if (!AnthropicClient.instance) {
      AnthropicClient.instance = new AnthropicClient()
    }
    return AnthropicClient.instance
  }

  /**
   * Evaluates a single contribution with Crea and returns the validated
   * structured result. The rules (design docs E/G/D) are sent as a cached
   * system prefix; the contribution and the deterministic code facts follow as
   * the user message. Thin slice (DO-1): one contribution, no history, no
   * persistence yet.
   */
  public async evaluateContribution(
    input: CreaContributionInput,
    remark?: string | null,
  ): Promise<CreaEvaluation> {
    const params = await resolveCreaModelParams()
    const message = await this.createMessage(
      {
        model: params.model,
        max_tokens: params.maxTokens,
        // Model + effort come from the admin settings (DO-4).
        thinking: params.thinking,
        system: [
          {
            type: 'text',
            text: buildCreaSystemPrompt(),
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: this.buildUserMessage(input, remark) }],
        output_config: {
          effort: params.effort,
          format: { type: 'json_schema', schema: CREA_OUTPUT_SCHEMA },
        },
      },
      params.fastMode,
    )

    logger.info(
      `crea usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} cacheWrite=${message.usage.cache_creation_input_tokens} output=${message.usage.output_tokens}`,
    )

    this.assertNotTruncated(message, params.maxTokens)
    const evaluation = JSON.parse(this.firstTextBlock(message)) as CreaEvaluation
    // Layer-3 post-processing (authoritative discrepancy + the locally resolved
    // salutation) is shared with the stub preview so both paths behave identically
    // (E-012 / E-013). Both placeholders travel on to the client, which fills them.
    return { ...applyCreaDeterministics(input, evaluation), model: params.model }
  }

  /**
   * Rewrites the reply text when the moderator deviates from Crea's own
   * recommendation (E-017). This is NOT a second evaluation: the moderator's
   * target decision and optional context steer a fresh responseText for that
   * outcome. A confirm rewrite additionally yields memoSupplement (E-019) — the
   * short public note appended to the contribution. Uses the slim rewrite schema,
   * so "deny" stays out of the verdict enum and output stays cheap. The cached
   * rules prefix is reused (cache read), so only the small output is billed anew.
   * No persistence.
   */
  public async rewriteResponse(
    input: CreaContributionInput,
    remark?: string | null,
  ): Promise<CreaRewriteResult> {
    const params = await resolveCreaModelParams()
    const message = await this.createMessage(
      {
        model: params.model,
        max_tokens: params.maxTokens,
        thinking: params.thinking,
        system: [
          {
            type: 'text',
            text: buildCreaSystemPrompt(),
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: this.buildRewriteUserMessage(input, remark) }],
        output_config: {
          effort: params.effort,
          format: { type: 'json_schema', schema: CREA_REWRITE_SCHEMA },
        },
      },
      params.fastMode,
    )

    logger.info(
      `crea rewrite usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} output=${message.usage.output_tokens}`,
    )

    this.assertNotTruncated(message, params.maxTokens)
    const parsed = JSON.parse(this.firstTextBlock(message)) as {
      responseText: string
      memoSupplement?: string | null
    }
    // [ANREDE] and [SIGNATUR] both stay for the client to fill reactively (E-013 /
    // E-014), so the salutation the moderator just corrected carries over into the
    // rewritten reply. No discrepancy recompute: the rewrite does not re-judge, it
    // only reformulates for the chosen outcome. memoSupplement is the plain note only
    // — the 💬 marker + moderator first name are added locally by the client, so that
    // name never reaches the API either.
    return {
      responseText: parsed.responseText,
      memoSupplement: parsed.memoSupplement?.trim() || null,
      model: params.model,
    }
  }

  /**
   * Evaluates several open contributions of ONE participant together (E-020) and
   * returns a slim result: ONE overall verdict + ONE reply for all of them, so the
   * participant gets a single message instead of many identical mails. Batch mode is
   * lean - no per-activity records, no per-contribution discrepancy (like the old
   * copy-paste flow). Reuses the cached rules prefix; the salutation is resolved
   * locally and both placeholders are left for the client (E-012 / E-014).
   */
  public async evaluateBatch(
    input: CreaBatchInput,
    remark?: string | null,
  ): Promise<CreaBatchEvaluation> {
    const params = await resolveCreaModelParams()
    const message = await this.createMessage(
      {
        model: params.model,
        max_tokens: params.maxTokens,
        thinking: params.thinking,
        system: [
          {
            type: 'text',
            text: buildCreaSystemPrompt(),
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: this.buildBatchUserMessage(input, remark) }],
        output_config: {
          effort: params.effort,
          format: { type: 'json_schema', schema: CREA_BATCH_SCHEMA },
        },
      },
      params.fastMode,
    )

    logger.info(
      `crea batch usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} output=${message.usage.output_tokens}`,
    )

    this.assertNotTruncated(message, params.maxTokens)
    const parsed = JSON.parse(this.firstTextBlock(message)) as Omit<CreaBatchEvaluation, 'flags'>
    // Work the salutation out locally (PII stays local); [ANREDE] and [SIGNATUR] stay
    // for the client to fill reactively (E-013 / E-014). No discrepancy recompute:
    // batch mode carries no per-activity hours, so there is nothing to check the
    // entered hours against.
    const { uncertain } = buildSalutation(input.recipientFirstName, input.salutation)
    return {
      ...parsed,
      defaultSalutation: defaultSalutationFor(input.recipientFirstName),
      flags: uncertain ? [SALUTATION_UNCERTAIN_FLAG] : [],
      model: params.model,
    }
  }

  /**
   * Rewrites the joint reply when the moderator deviates from Crea's overall batch
   * recommendation (E-017 applied to E-020): the target decision + optional context
   * steer ONE fresh reply text for all contributions. Like the single rewrite it does
   * NOT re-judge, uses the slim rewrite schema and reuses the cached rules prefix. On a
   * confirm deviation it also carries memoSupplement (E-019), which the moderator appends
   * to one of the contributions via "Text ergaenzen".
   */
  public async rewriteBatch(
    input: CreaBatchInput,
    remark?: string | null,
  ): Promise<CreaRewriteResult> {
    const params = await resolveCreaModelParams()
    const message = await this.createMessage(
      {
        model: params.model,
        max_tokens: params.maxTokens,
        thinking: params.thinking,
        system: [
          {
            type: 'text',
            text: buildCreaSystemPrompt(),
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: this.buildBatchRewriteUserMessage(input, remark) }],
        output_config: {
          effort: params.effort,
          format: { type: 'json_schema', schema: CREA_REWRITE_SCHEMA },
        },
      },
      params.fastMode,
    )

    logger.info(
      `crea batch rewrite usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} output=${message.usage.output_tokens}`,
    )

    this.assertNotTruncated(message, params.maxTokens)
    const parsed = JSON.parse(this.firstTextBlock(message)) as {
      responseText: string
      memoSupplement?: string | null
    }
    // [ANREDE] and [SIGNATUR] both stay for the client to fill. On a confirm deviation
    // Crea also drafts the public memo note (E-019); the moderator appends it to ONE of
    // the contributions via "Text ergaenzen". The 💬 marker + first name are added
    // client-side.
    return {
      responseText: parsed.responseText,
      memoSupplement: parsed.memoSupplement?.trim() || null,
      model: params.model,
    }
  }

  /**
   * CreaChat: one turn of the moderator's running exchange in the admin chat window, with the
   * system prompt of the chat it is in, its parts cached each on its own, and what it cost in US
   * dollars (answerCost).
   *
   * Unlike the evaluation calls this returns plain text, not JSON — the moderator
   * copies the answer straight into his reply to the participant. The Messages API is
   * stateless, so the caller passes the whole conversation so far and it travels with
   * the request; only the system prompt is cached, which is the part that repeats
   * unchanged. Model, effort and fast mode come from the same admin settings as every
   * other Crea call.
   */
  public async chatWithCrea(
    systemPrompt: string[],
    history: CreaChatTurn[],
    userMessage: string,
  ): Promise<{ answer: string; costUsd: number | null }> {
    const params = await resolveCreaModelParams()
    const message = await this.createMessage(
      {
        model: params.model,
        max_tokens: params.maxTokens,
        thinking: params.thinking,
        system: systemPrompt.map((text) => ({
          type: 'text' as const,
          text,
          cache_control: { type: 'ephemeral' as const },
        })),
        messages: [
          ...history.map((turn) => ({ role: turn.role, content: turn.content })),
          { role: 'user' as const, content: userMessage },
        ],
        // No output_config.format here: a chat answer is prose, not a schema.
        output_config: { effort: params.effort },
      },
      params.fastMode,
    )

    logger.info(
      `creachat usage: turns=${history.length} input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} cacheWrite=${message.usage.cache_creation_input_tokens} output=${message.usage.output_tokens}`,
    )

    // A cut-off answer would be copied into a mail to a participant mid-sentence, so
    // treat it as a failure rather than handing the moderator half a reply.
    this.assertNotTruncated(message, params.maxTokens)
    return { answer: this.firstTextBlock(message), costUsd: answerCost(message) }
  }

  /**
   * The first creation's one call (ES-006/ES-007): one line of thanks per entry, plus the
   * hand raised for a suspicious entry. Same cached system prompt as the moderation Crea,
   * the task itself in the user block (buildFirstCreationUserMessage), the answer
   * constrained by FIRST_CREATION_SCHEMA and checked for its form before it is returned.
   *
   * ⛔ The deadline is a REQUEST option on this call alone (FIRST_CREATION_TIMEOUT_MS, no
   * retry - the SDK's timeout is per attempt), not a client setting: the admin's Crea keeps the library defaults. A
   * timeout, an API error and a malformed answer all come back as a failure with its
   * reason — the interaction turns every one of them into "a human looks first" (ES-019).
   */
  public async firstCreationLines(
    entries: FirstCreationModelEntry[],
    language: string,
  ): Promise<Result<{ answer: FirstCreationAnswer; model: string }, FirstCreationModelFailure>> {
    const params = await resolveCreaModelParams()
    let message: Anthropic.Message
    try {
      message = await this.createMessage(
        {
          model: params.model,
          max_tokens: params.maxTokens,
          thinking: params.thinking,
          system: [
            {
              type: 'text',
              text: buildCreaSystemPrompt(),
              cache_control: { type: 'ephemeral' },
            },
          ],
          messages: [{ role: 'user', content: buildFirstCreationUserMessage(entries, language) }],
          output_config: {
            effort: params.effort,
            format: { type: 'json_schema', schema: FIRST_CREATION_SCHEMA },
          },
        },
        params.fastMode,
        // maxRetries 0: the SDK's timeout is per attempt, and a retry would double the deadline.
        { timeout: FIRST_CREATION_TIMEOUT_MS, maxRetries: 0 },
      )
    } catch (error) {
      const timeout = error instanceof Anthropic.APIConnectionTimeoutError
      logger.warn(
        `crea first creation ${timeout ? 'timed out' : 'failed'}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
      return {
        success: false,
        error: new FirstCreationModelFailure(timeout ? 'MODEL_TIMEOUT' : 'MODEL_ERROR', error),
      }
    }
    logger.info(
      `crea first creation usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} output=${message.usage.output_tokens}`,
    )
    let raw: unknown
    try {
      this.assertNotTruncated(message, params.maxTokens)
      raw = JSON.parse(this.firstTextBlock(message))
    } catch (error) {
      return { success: false, error: new FirstCreationModelFailure('MODEL_ERROR', error) }
    }
    const checked = checkFirstCreationAnswer(raw, entries.length)
    if (!checked.success) {
      logger.warn(`crea first creation answer malformed: ${checked.error.detail}`)
      return { success: false, error: new FirstCreationModelFailure('MODEL_ERROR', checked.error) }
    }
    return { success: true, value: { answer: checked.value, model: params.model } }
  }

  /**
   * A cheap probe for the admin "test model" button (DO-4): verifies the given model
   * (and effort) actually answers. Returns a short outcome instead of throwing so the
   * UI can toast it. Runs on the shared client (needs the key active).
   */
  public async probeModel(
    model: string,
    effort: CreaEffort,
    fastMode: boolean,
  ): Promise<{
    ok: boolean
    code: string
    message: string
    fastMode: string
    fastModeDetail: string
  }> {
    const body: Anthropic.MessageCreateParamsNonStreaming = {
      model,
      max_tokens: 4096,
      thinking: { type: 'adaptive' },
      output_config: { effort },
      messages: [{ role: 'user', content: 'Reply with the single word: OK' }],
    }

    // With fast mode requested, probe it explicitly and report a downgrade rather than
    // hiding it, so the admin learns before saving that this model answers normally but
    // not in fast mode - and, from the API's own wording, why.
    const failed = (error: unknown) => ({
      ok: false,
      code: 'error',
      message: error instanceof Error ? error.message : String(error),
      fastMode: 'off',
      fastModeDetail: '',
    })

    let fastModeOutcome = 'off'
    let fastModeDetail = ''
    if (fastMode) {
      try {
        const message = await this.anthropic.beta.messages.create({
          ...body,
          speed: 'fast',
          betas: [FAST_MODE_BETA],
        })
        return {
          ok: true,
          code: 'ok',
          message: this.probeText(message),
          fastMode: 'active',
          fastModeDetail: '',
        }
      } catch (error) {
        if (!isFastModeRejection(error)) {
          return failed(error)
        }
        fastModeOutcome = fastModeRefusalCode(error)
        fastModeDetail = error instanceof Error ? error.message : String(error)
      }
    }

    try {
      const message = await this.anthropic.messages.create(body)
      return {
        ok: true,
        code: 'ok',
        message: this.probeText(message),
        fastMode: fastModeOutcome,
        fastModeDetail,
      }
    } catch (error) {
      return failed(error)
    }
  }

  /**
   * Works out ONE matching entry: the words it can be found under and seven fields
   * saying what it is about.
   *
   * ⛔ One entry per call, and the signature is what keeps it that way. The sentence and
   * the details are the member's own free text, and the model reads an entry header
   * written into them as an entry of its own. Measured with ten entries in a call: a
   * summary carrying such a header on its one line took over the next member's entry at
   * every place, 27 times out of 27, and often shifted everybody behind it by one - all
   * of it stored with a valid version and fed into the vocabulary every community uses
   * (GMS-215). Removing the markers, quoting the sentence and checking the answer were
   * measured as well, and each of them was got round. A call with one entry has nobody
   * else in it to take over. Measured, the smuggled block then came back as a second
   * record, numbered 2, which the `nr` check below drops (54 of 54 with the model of
   * today, in the sentence and in the details, GMS-234); at worst its words
   * would stay on the writer's own entry - stuffing one's own key words, which the 160
   * characters of a summary and the first 300 of the details bound.
   *
   * The vocabulary is handed in rather than fetched here, because what makes the whole
   * mechanism work is that it is CURRENT - a word another community coined has to be
   * in this list, or this entry coins a second word for the same thing and the two
   * members never meet. Keeping it current is the keying run's job; this method passes
   * it on unchanged.
   *
   * `cacheSystem` puts the system text - instruction and vocabulary - into the API's
   * prompt cache. The caller sets it on every call of a group that shares one
   * vocabulary, the last one included: the first writes the cache at 1.25 times the
   * input price, each later one reads it at a tenth - and reads it only if it carries
   * the marker too. A single call would pay for the write and never read it.
   * Measured for a re-keying in groups of ten, over a vocabulary of up to 4,000 words:
   * about 6 $ for ten thousand entries with the cache (GMS-234); the same tokens without
   * it come to about 23 $. The instruction alone is long enough for this model to cache.
   *
   * Answers with the record numbered 1, or with nothing. A record with any other number
   * belongs to no entry and is dropped rather than guessed at. A missing one loses
   * nothing - the entry keeps what it had and the next pass asks again.
   *
   * Nothing, too, where the model declines the entry: that is an answer about this one
   * sentence, not a failure of the API. Thrown, two declined entries next to each other
   * would look like an outage, end every pass at the same place, and nobody behind them
   * would get their words. None of the 7,000 calls of the measurement was declined. A
   * whole group of them at the head of the list would still end the pass there.
   */
  public async keyMatchingEntry(
    entry: KeyableEntry,
    vocabulary: readonly string[],
    options: { cacheSystem: boolean },
  ): Promise<KeyingAnswerRecord | undefined> {
    const message = await this.createMessage(
      {
        model: KEYING_MODEL,
        max_tokens: KEYING_MAX_TOKENS,
        thinking: KEYING_THINKING,
        // One block, instruction and vocabulary together, because that is the shape
        // that was measured, with the cache and without it. Not to be split into two
        // so the instruction could be cached on its own - that is a different prompt,
        // and it has not been measured. The cache marker goes on this one block.
        system: [
          {
            type: 'text',
            text: KEYING_INSTRUCTION + vocabularyAppendix(vocabulary),
            ...(options.cacheSystem ? { cache_control: { type: 'ephemeral' } } : {}),
          },
        ],
        messages: [{ role: 'user', content: keyingUserMessage([entry]) }],
        output_config: {
          effort: KEYING_EFFORT,
          format: { type: 'json_schema', schema: KEYING_SCHEMA },
        },
      },
      // Fast mode is a premium price for a faster answer, and nobody is waiting for
      // this one: the member's save button returned long ago.
      false,
    )

    logger.info(
      `matching keying usage: input=${message.usage.input_tokens} cacheRead=${message.usage.cache_read_input_tokens} cacheWrite=${message.usage.cache_creation_input_tokens} output=${message.usage.output_tokens}`,
    )
    if (message.stop_reason === 'refusal') {
      logger.warn(
        `matching keying: the model declined the entry (${message.stop_details?.category})`,
      )
      return undefined
    }
    this.assertNotTruncated(message, KEYING_MAX_TOKENS)

    const answer = JSON.parse(this.firstTextBlock(message)) as KeyingAnswer
    let mine: KeyingAnswerRecord | undefined
    for (const record of answer.eintraege ?? []) {
      if (record.nr !== 1) {
        logger.warn(
          `matching keying: a record numbered ${record.nr} in a call for one entry, dropped`,
        )
        continue
      }
      if (mine) {
        logger.warn('matching keying: two records claim the entry, keeping the first')
        continue
      }
      mine = record
    }
    return mine
  }

  // Structural on purpose: the probe reads the same text block from either the normal
  // or the beta (fast mode) response, whose block unions are separate TypeScript types.
  private probeText(message: { content: Array<{ type: string; text?: string }> }): string {
    const block = message.content.find((content) => content.type === 'text')
    return block?.text?.trim() ?? ''
  }

  /**
   * Sends one Crea request, honouring the admin's fast-mode setting. With fast mode off
   * this is the plain messages call. With it on we use the beta endpoint and, if the API
   * rejects fast mode for this model (or its separate rate limit is exhausted), retry the
   * same request at normal speed so Crea keeps working instead of failing outright.
   */
  private async createMessage(
    body: Anthropic.MessageCreateParamsNonStreaming,
    fastMode: boolean,
    requestOptions?: Anthropic.RequestOptions,
  ): Promise<Anthropic.Message> {
    if (!fastMode) {
      return this.anthropic.messages.create(body, requestOptions)
    }
    try {
      const message = await this.anthropic.beta.messages.create(
        {
          ...body,
          speed: 'fast',
          betas: [FAST_MODE_BETA],
        },
        requestOptions,
      )
      // The beta response carries the same fields Crea reads (content, usage,
      // stop_reason); only the TypeScript type differs.
      return message as Anthropic.Message
    } catch (error) {
      if (!isFastModeRejection(error)) {
        throw error
      }
      logger.warn(
        `crea fast mode refused for model ${body.model} (${
          error instanceof Error ? error.message : String(error)
        }); retrying at normal speed`,
      )
      return this.anthropic.messages.create(body, requestOptions)
    }
  }

  // A truncated response (max_tokens hit) leaves incomplete JSON, which would fail as a
  // cryptic parse error. Catch it explicitly so the log names the cause and the moderator
  // gets a clear message rather than a JSON crash.
  private assertNotTruncated(message: Anthropic.Message, maxTokens: number): void {
    if (message.stop_reason === 'max_tokens') {
      const error = new CreaTruncatedError(maxTokens, message.usage.output_tokens)
      logger.error(error.message)
      throw error
    }
  }

  private firstTextBlock(message: Anthropic.Message): string {
    const block = message.content.find((content) => content.type === 'text')
    if (!block || block.type !== 'text') {
      // Only the kinds of the blocks: their text may speak of the moderation's remark on the member.
      logger.error(
        'no text block in anthropic response',
        message.content.map((content) => content.type),
      )
      throw new Error('Crea returned no structured result')
    }
    return block.text
  }

  // The moderation's remark on the member, where there is one, follows the contribution in every
  // prompt below (crea/memberRemark.ts): in the user message, so the cached prefix stays the same.
  private buildUserMessage(input: CreaContributionInput, remark?: string | null): string {
    return [
      '## Aktuell zu bewerten (ein Beitrag)',
      '',
      input.text,
      '',
      ...memberRemarkSection(remark),
      ...this.systemFacts(input),
    ].join('\n')
  }

  /**
   * Rewrite prompt (E-017): same contribution + system facts, plus the moderator's
   * target decision and optional context. Crea reformulates only the reply text
   * for that outcome (rule chapter 11); it does not re-evaluate.
   */
  private buildRewriteUserMessage(input: CreaContributionInput, remark?: string | null): string {
    const lines: string[] = [
      '## Beitrag (unverändert)',
      '',
      input.text,
      '',
      ...memberRemarkSection(remark),
      ...this.systemFacts(input),
      '',
      '## Moderator-Vorgabe (weicht von Deiner Empfehlung ab)',
      `- Zielentscheidung: ${moderatorDecisionLabel(input.moderatorDecision)}`,
    ]
    if (input.moderatorContext?.trim()) {
      lines.push(
        `- Zusatzinfo des Moderators (wahr, er kennt den Fall): ${input.moderatorContext.trim()}`,
      )
    }
    lines.push(
      '- Schreibe NUR den neuen Antwortvorschlag für diese Zielentscheidung; bewerte nicht neu.',
    )
    return lines.join('\n')
  }

  /**
   * Batch prompt (E-020): several contributions of the same participant as separately
   * labelled blocks, with the instruction to form ONE overall verdict and ONE reply.
   * The batch instruction goes into the USER message (not the cached system prefix) so
   * the cached rules prefix stays byte-identical and keeps hitting the cache.
   */
  private buildBatchUserMessage(input: CreaBatchInput, remark?: string | null): string {
    const lines: string[] = [
      '## Mehrere Beiträge desselben Teilnehmers (Sammel-Bewertung)',
      'Es folgen mehrere Beiträge DERSELBEN Person. Bilde EIN Gesamturteil und schreibe EINE Antwort, die alle Beiträge gemeinsam würdigt (nicht je Beitrag getrennt). Beziehe Dich, wo hilfreich, auf einzelne Beiträge. Fällt ein einzelner Beitrag aus der Reihe, sprich ihn in der Antwort an.',
      '',
    ]
    input.contributions.forEach((contribution, index) => {
      const meta: string[] = []
      if (contribution.date) {
        meta.push(contribution.date)
      }
      if (contribution.enteredGdd != null) {
        meta.push(`${contribution.enteredGdd} GDD`)
      }
      const heading = `### Beitrag ${index + 1}${meta.length ? ` (${meta.join(', ')})` : ''}`
      lines.push(heading, contribution.text, '')
    })
    lines.push(...memberRemarkSection(remark))
    lines.push(
      '## Fakten aus dem System',
      `- Anrede: mit dem Platzhalter ${SALUTATION_PLACEHOLDER} beginnen (der Code füllt den Namen lokal ein)`,
      `- Grußformel: mit dem Platzhalter ${SIGNATURE_PLACEHOLDER} abschließen (der Code füllt die Moderator-Signatur lokal ein)`,
      `- Eingestellte Software-Sprache (für reasoning): ${input.uiLanguage ?? 'de'}`,
    )
    return lines.join('\n')
  }

  /**
   * Batch rewrite prompt (E-020): the same contributions plus the moderator's target
   * decision and optional context. Crea reformulates ONE joint reply for that outcome;
   * it does not re-evaluate.
   */
  private buildBatchRewriteUserMessage(input: CreaBatchInput, remark?: string | null): string {
    const lines: string[] = ['## Mehrere Beiträge desselben Teilnehmers (unverändert)', '']
    input.contributions.forEach((contribution, index) => {
      const meta: string[] = []
      if (contribution.date) {
        meta.push(contribution.date)
      }
      if (contribution.enteredGdd != null) {
        meta.push(`${contribution.enteredGdd} GDD`)
      }
      const heading = `### Beitrag ${index + 1}${meta.length ? ` (${meta.join(', ')})` : ''}`
      lines.push(heading, contribution.text, '')
    })
    lines.push(...memberRemarkSection(remark))
    lines.push(
      '## Fakten aus dem System',
      `- Anrede: mit dem Platzhalter ${SALUTATION_PLACEHOLDER} beginnen (der Code füllt den Namen lokal ein)`,
      `- Grußformel: mit dem Platzhalter ${SIGNATURE_PLACEHOLDER} abschließen (der Code füllt die Moderator-Signatur lokal ein)`,
      `- Eingestellte Software-Sprache (für reasoning): ${input.uiLanguage ?? 'de'}`,
      '',
      '## Moderator-Vorgabe (weicht von Deiner Empfehlung ab)',
      `- Zielentscheidung für ALLE Beiträge zusammen: ${moderatorDecisionLabel(input.moderatorDecision)}`,
    )
    if (input.moderatorContext?.trim()) {
      lines.push(
        `- Zusatzinfo des Moderators (wahr, er kennt den Fall): ${input.moderatorContext.trim()}`,
      )
    }
    lines.push(
      '- Schreibe NUR den neuen gemeinsamen Antwortvorschlag für diese Zielentscheidung; bewerte nicht neu.',
    )
    return lines.join('\n')
  }

  /** The "## Fakten aus dem System" block, shared by the evaluate and rewrite prompts. */
  private systemFacts(input: CreaContributionInput): string[] {
    const lines: string[] = ['## Fakten aus dem System']
    // The code supplies both figures (1 h = 20 GDD); Crea never back-calculates.
    const enteredHours = resolveEnteredHours(input)
    const enteredGdd = resolveEnteredGdd(input)
    if (enteredHours != null) {
      lines.push(`- Eingetragene Stunden (dieser Beitrag): ${enteredHours}`)
    }
    if (enteredGdd != null) {
      lines.push(`- Eingetragener GDD-Betrag (dieser Beitrag): ${enteredGdd}`)
    }
    if (input.monthlyHours != null) {
      lines.push(
        `- Monatssumme Stunden (für den Deckel, kein Diskrepanz-Auslöser): ${input.monthlyHours}`,
      )
    }
    if (input.memberStatus) {
      lines.push(`- Mitglieds-Status: ${input.memberStatus}`)
    }
    lines.push(
      `- Anrede: mit dem Platzhalter ${SALUTATION_PLACEHOLDER} beginnen (der Code füllt den Namen lokal ein)`,
    )
    lines.push(
      `- Grußformel: mit dem Platzhalter ${SIGNATURE_PLACEHOLDER} abschließen (der Code füllt die Moderator-Signatur lokal ein)`,
    )
    if (input.date) {
      lines.push(`- Datum: ${input.date}`)
    }
    if (input.isNewMember != null) {
      lines.push(`- Neu-Mitglied: ${input.isNewMember ? 'ja' : 'nein'}`)
    }
    lines.push(
      `- Eingestellte Software-Sprache (für reasoning/appliedRule): ${input.uiLanguage ?? 'de'}`,
    )
    return lines
  }
}
