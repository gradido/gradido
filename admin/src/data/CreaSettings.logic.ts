// AI-GENERATED — not an architecture reference
import type { FirstCreationSigner } from './CreaSettings.schema'

const SIGNER_REASONS = [
  'NOT_FOUND',
  'DELETED',
  'NOT_MODERATION',
  'SCOPED',
  'IS_MEMBER',
  'NOT_CONFIGURED',
]

/** The words for why somebody cannot sign; null for a code unknown here, shown as it came. */
export const signerReasonKey = (code: string) =>
  SIGNER_REASONS.includes(code) ? `crea.settings.signerReason.${code}` : null

/** The code of a refusal of the server -- `FIRST_CREATION_SIGNER_UNAVAILABLE: <code>` --, or null. */
export const refusedSignerCode = (message: string) =>
  message.match(/FIRST_CREATION_SIGNER_UNAVAILABLE: (\w+)/)?.[1] ?? null

/** The signer by their name, else their alias, else their number. */
export const signerName = ({ firstName, lastName, alias, userId }: FirstCreationSigner) =>
  [firstName, lastName].filter(Boolean).join(' ') || alias || `#${userId}`

/** Who is offered as signer: an administrator or a moderator. The server has the last word. */
export const maySign = (role: string | null) =>
  role === 'ADMIN' || role === 'MODERATOR' || role === 'MODERATOR_AI'

/** The families offered. Their version is typed, so a new one needs no release. */
export const MODEL_FAMILIES = ['Opus', 'Sonnet', 'Haiku', 'Fable']

/** A model as the form holds it. A name that is no family with a version stands whole as `family`. */
export interface ModelChoice {
  family: string
  version: string
}

/** The stored model -- null for the server's default -- as the form shows it. */
export function modelChoice(model: string | null): ModelChoice {
  const [, name, version] = model?.match(/^claude-([a-z]+)-(\d{1,2}(?:-\d{1,2})?)$/) ?? []
  const family = MODEL_FAMILIES.find((offered) => offered.toLowerCase() === name)
  return family && version
    ? { family, version: version.replace('-', '.') }
    : { family: model ?? '', version: '' }
}

/** The name the API knows, '' for the server's default; null while a family lacks its version. */
export function modelName({ family, version }: ModelChoice) {
  if (!MODEL_FAMILIES.includes(family)) {
    return family
  }
  const [, major, minor] = version.trim().match(/^(\d{1,2})(?:[.,-](\d{1,2}))?$/) ?? []
  return major ? ['claude', family.toLowerCase(), major, minor].filter(Boolean).join('-') : null
}

const FAST_MODE_NOTES: Record<string, string> = {
  active: 'crea.settings.fastModeActive',
  // busy now -- something else than "this model cannot"
  rate_limited: 'crea.settings.fastModeBusy',
  refused: 'crea.settings.fastModeRefused',
}

/** What a test of the model adds about the fast mode; null where nothing. */
export const fastModeNoteKey = (fastMode: string) => FAST_MODE_NOTES[fastMode] ?? null
