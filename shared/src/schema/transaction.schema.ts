import * as v from 'valibot'
import {
  MEMO_MAX_CHARS,
  MEMO_MIN_CHARS,
  SUBJECT_MAX_CHARS,
  SUBJECT_MIN_CHARS,
} from '../const/constants'

/**
 * A memo as it is stored or comes from another community: its length only, as the column holds
 * it. Not for what a member types (`memoSchemaWithMessages`): older transactions carry memos
 * shorter than MEMO_MIN_CHARS, and a memo that is read is never changed, not even trimmed.
 */
export const storedMemoSchema = v.pipe(v.string(), v.maxLength(MEMO_MAX_CHARS))
export type Memo = v.InferOutput<typeof storedMemoSchema>

/**
 * What a transaction is for, as a member types it: blanks around it are neither counted nor
 * kept. A form passes its own sentences.
 */
export function memoSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(messages.required ?? 'The memo is required'),
    v.minLength(MEMO_MIN_CHARS, messages.tooShort ?? 'The memo is too short'),
    v.maxLength(MEMO_MAX_CHARS, messages.tooLong ?? 'The memo is too long'),
  )
}

/** The subject of a transaction's mail, as a member types it. A form passes its own sentences. */
export function subjectSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(messages.required ?? 'The subject is required'),
    v.minLength(SUBJECT_MIN_CHARS, messages.tooShort ?? 'The subject is too short'),
    v.maxLength(SUBJECT_MAX_CHARS, messages.tooLong ?? 'The subject is too long'),
  )
}

/**
 * The code of a link to redeem, as an address carries it: a transaction link's 24 hex
 * characters (backend, `transactionLinkCode`), a contribution link's the same with `CL-` before.
 */
export const redeemCodeSchema = v.pipe(v.string(), v.regex(/^(CL-)?[0-9a-f]{24}$/))
