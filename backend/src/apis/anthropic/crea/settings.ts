// AI-GENERATED — not an architecture reference
import { dbSelectCreaSettings, dbUpsertCreaModerationSettings } from 'database'
import { CONFIG } from '@/config'

// Global Crea runtime settings (DO-4): the Claude model + effort an admin picks in
// the admin UI, stored as a single-row singleton (crea_settings, id = 1) and applied
// for all moderators. Read on every Crea call so a change takes effect at once; the
// env ANTHROPIC_MODEL is the fallback when no model is stored.

export const CREA_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type CreaEffort = (typeof CREA_EFFORTS)[number]

/**
 * Anything that is no level counts as 'low'. That includes a stored 'disabled': the newer
 * models refuse a call that switches thinking off.
 */
export function toCreaEffort(value: string | null | undefined): CreaEffort {
  return CREA_EFFORTS.find((effort) => effort === value) ?? 'low'
}

export interface StoredCreaSettings {
  model: string | null
  effort: CreaEffort
  fastMode: boolean
}

/** The raw stored settings for the admin UI (model null = "use the env default"). */
export async function readCreaSettings(): Promise<StoredCreaSettings> {
  const row = await dbSelectCreaSettings()
  return {
    model: row?.model ?? null,
    effort: toCreaEffort(row?.effort),
    fastMode: row?.fastMode ?? false,
  }
}

/** Upserts the singleton settings row. An empty/blank model clears the override. */
export async function writeCreaSettings(
  model: string | null,
  effort: CreaEffort,
  fastMode: boolean,
): Promise<StoredCreaSettings> {
  const trimmed = model?.trim()
  const stored = { model: trimmed ? trimmed : null, effort, fastMode }
  await dbUpsertCreaModerationSettings(stored)
  return stored
}

/** The env-configured fallback model, shown to the admin and used when none is stored. */
export function defaultCreaModel(): string {
  return CONFIG.ANTHROPIC_MODEL
}

export interface CreaModelParams {
  model: string
  thinking: { type: 'adaptive' }
  effort: CreaEffort
  maxTokens: number
  fastMode: boolean
}

/**
 * The effective request parameters (model + thinking/effort + fast mode) for one
 * Anthropic call: adaptive thinking at the chosen effort.
 *
 * On the 16000: it holds the reasoning and the JSON after it. That JSON is usually small, but
 * a contribution with many activities (e.g. a long, semicolon-separated list) yields a longer
 * activities array plus reasoning and reply, and cut off mid-JSON it reaches the moderator as
 * a parse error. This is only a ceiling — normal calls stop well before it, so the generous
 * limit costs nothing.
 */
export async function resolveCreaModelParams(): Promise<CreaModelParams> {
  const { model, effort, fastMode } = await readCreaSettings()
  return {
    model: model ?? CONFIG.ANTHROPIC_MODEL,
    thinking: { type: 'adaptive' },
    effort,
    maxTokens: 16000,
    fastMode,
  }
}
