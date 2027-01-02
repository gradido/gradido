// AI-GENERATED — not an architecture reference
import type { ChatMessage } from './AiChat.schema'

/**
 * The one message the interface sends rather than the moderator: it opens a conversation, and
 * Crea answers with her greeting. Never shown.
 */
export const BOOTSTRAP_COMMAND = '/start'

const SIGNATURE = '[SIGNATUR]'

const ERROR_KEYS: Record<string, string> = {
  api_inactive: 'ai.error-api-inactive',
  thread_not_found: 'ai.error-thread-not-found',
  output_too_long: 'ai.error-output-too-long',
  send_failed: 'ai.error-send-failed',
}

/** The words for an error code of the server; a code unknown here gets a sentence all the same. */
export const chatErrorKey = (code: string) => ERROR_KEYS[code] ?? 'ai.error-unknown'

/**
 * Crea's words with the moderator's signature in place of hers, as shown and as copied. Only
 * hers: what the moderator pasted is somebody else's.
 */
export const withSignature = ({ content, role }: ChatMessage, signature: string) =>
  signature && role === 'assistant' ? content.split(SIGNATURE).join(signature) : content

// The two lines Crea's prompt in the support names
// (backend/src/apis/anthropic/crea/support/prompt.ts), bold or as a heading as well.
const LETTER_LINE = /^[ \t*#]*===[ \t]*ANTWORT[ \t]*===[ \t*:]*$/m
const HINTS_LINE = /^[ \t*#]*===[ \t]*FÜR DICH[ \t]*===[ \t*:]*/m

/**
 * Crea's answer in the support, parted by those lines: the letter to be sent, and the hints to the
 * person who sends it, one each. What she wrote before the letter is a hint too, not part of what
 * is copied. Null where neither line is there: an answer to a question.
 */
export const letterParts = (content: string) => {
  const text = content.normalize('NFC')
  if (!LETTER_LINE.test(text) && !HINTS_LINE.test(text)) {
    return null
  }
  const begun = text.split(LETTER_LINE)
  const before = begun.length > 1 ? begun[0] : ''
  const [letter, ...hints] = begun
    .slice(begun.length > 1 ? 1 : 0)
    .join('\n')
    .split(HINTS_LINE)
  return {
    letter: letter.trim(),
    hints: [before, ...hints]
      .join('\n')
      .split('\n')
      .map((line) => line.replace(/^\s*(?:-|\d+\.)\s+/, '').trim())
      // a line of marks alone says nothing
      .filter((line) => /[\p{L}\p{N}]/u.test(line)),
  }
}

/** The words of a letter, with the places in square brackets apart: they are still to be settled. */
export const openPlaces = (letter: string) =>
  letter
    .split(/(\[[^\]]+\])/)
    .filter((text) => text !== '')
    .map((text) => ({ text, open: /^\[[^\]]+\]$/.test(text) }))

/** Whether Crea left a place for a signature there is none for. */
export const signatureMissing = (messages: ChatMessage[], signature: string) =>
  !signature &&
  messages.some(({ role, content }) => role === 'assistant' && content.includes(SIGNATURE))

/**
 * A stored conversation as the chat takes it up: its id -- none where its first message is an
 * error, so the next message starts a fresh one -- and its messages without the opening word.
 */
export const resumed = (messages: ChatMessage[]) => ({
  threadId: messages[0]?.threadId ?? '',
  messages: messages.filter(({ content }) => content !== BOOTSTRAP_COMMAND),
})
