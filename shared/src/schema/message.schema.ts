import * as v from 'valibot'
import {
  MESSAGE_MAX_CHARS,
  MESSAGE_MIN_CHARS,
  SUPPORT_TICKET_TEXT_MIN_CHARS,
} from '../const/constants'

// Counted in characters as a reader sees them, as the chat counts (core/src/crossCommunity/schema.ts):
// an emoji is one, not two UTF-16 units.
const characters = (text: string): number => Array.from(text).length

/**
 * A message to a contribution, in a conversation or in the thread of a support request, without
 * the blanks around it. A form passes its own sentences.
 */
export function messageSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(messages.required ?? 'The message is required'),
    v.check(
      (text) => characters(text) >= MESSAGE_MIN_CHARS,
      messages.tooShort ?? 'The message is too short',
    ),
    v.check(
      (text) => characters(text) <= MESSAGE_MAX_CHARS,
      messages.tooLong ?? 'The message is too long',
    ),
  )
}

/**
 * The words of a support request (SUA-015, SUA-020), without the blanks around them: those of a
 * message, and at least a few of them. A form passes its own sentences.
 */
export function supportTicketTextSchemaWithMessages(
  messages: { required?: string; tooShort?: string; tooLong?: string } = {},
) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(messages.required ?? 'The text is required'),
    v.check(
      (text) => characters(text) >= SUPPORT_TICKET_TEXT_MIN_CHARS,
      messages.tooShort ?? 'The text is too short',
    ),
    v.check(
      (text) => characters(text) <= MESSAGE_MAX_CHARS,
      messages.tooLong ?? 'The text is too long',
    ),
  )
}
