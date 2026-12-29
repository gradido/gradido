// AI-GENERATED — not an architecture reference
import { fileLinkService } from './FileLink.logic'

/** A piece of a thread's message as it is drawn; a record's date and amount null where unreadable. */
export type MessagePart =
  | { type: 'text' | 'bold' | 'link'; text: string }
  /** a link to files on a service the thread shows a card for, with the service's name */
  | { type: 'file'; text: string; service: string }
  | { type: 'date'; text: string; date: Date | null }
  | { type: 'amount'; text: string; amount: number | null }
  /** a change's record since 6b: the groups before it, `#tag` each, `text` empty for none */
  | { type: 'groups'; text: string }

const LINK =
  /(https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*))/i
// what ends the sentence behind a link, not the link
const SENTENCE_END = /[.:?]+$/
// [\s\S]: the bold shortcut wraps what is selected, line breaks too; lazy, so two runs stay two
const BOLD = /\*\*([\s\S]+?)\*\*/

// the forms the server writes a change's record in: Date.prototype.toString, a decimal with a point
const RECORD_DATE = /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{2} \d{4} \d{2}:\d{2}:\d{2} GMT[+-]\d{4}\b/
const RECORD_AMOUNT = /^-?\d+(\.\d+)?$/

const recordDate = (text: string) => {
  const date = new Date(text)
  return RECORD_DATE.test(text) && !Number.isNaN(date.getTime()) ? date : null
}

const recordAmount = (text: string) => (RECORD_AMOUNT.test(text) ? Number(text) : null)

// text and the bold runs in it, as parts
const textParts = (text: string): MessagePart[] => {
  const match = text.match(BOLD)
  if (!match || match.index === undefined) {
    return text ? [{ type: 'text', text }] : []
  }
  return [
    ...textParts(text.slice(0, match.index)),
    { type: 'bold', text: match[1] },
    ...textParts(text.slice(match.index + match[0].length)),
  ]
}

// The words with their links as parts. A file card is a block among the words: the space right
// before and behind it is left out, or a line break there would stand as an empty line.
const wordParts = (words: string): MessagePart[] => {
  const match = words.match(LINK)
  if (!match || match.index === undefined) {
    return textParts(words)
  }
  const text = match[0].replace(SENTENCE_END, '')
  const before = words.slice(0, match.index)
  const after = words.slice(match.index + text.length)
  const service = fileLinkService(text)
  return service
    ? [
        ...textParts(before.trimEnd()),
        { type: 'file', text, service },
        ...wordParts(after.trimStart()),
      ]
    : [...textParts(before), { type: 'link', text }, ...wordParts(after)]
}

/**
 * The words of a thread's message, as wallet and admin draw them: links to click, links to files
 * as cards (`fileLinkService`) and bold runs among the text, nothing of it markup. A change's record (`HISTORY`, `date\n---\nwords\n---\namount`
 * as ContributionMessage.builder writes it) with its date in front and its amount behind, and the
 * groups after it where the record holds them (`\n---\n#tag #tag`, empty for none: never an
 * amount); words that hold the dashes themselves keep them, a record of another shape shows as
 * it came.
 */
export function messageParts(message: string, type: string): MessagePart[] {
  let rest = message
  const parts: MessagePart[] = []
  let amount: string | undefined
  let groups: string | undefined
  if (type === 'HISTORY') {
    const split = message.split(/\n\s*---\n\s*/)
    const last = split[split.length - 1].trim()
    if (split.length >= 4 && (last === '' || last.startsWith('#'))) {
      groups = last
      split.pop()
    }
    if (split.length >= 3) {
      const date = split[0].trim()
      parts.push({ type: 'date', text: date, date: recordDate(date) })
      rest = split.slice(1, -1).join('\n---\n')
      amount = split[split.length - 1].trim()
    }
  }
  parts.push(...wordParts(rest))
  if (amount) {
    parts.push({ type: 'amount', text: amount, amount: recordAmount(amount) })
  }
  if (groups !== undefined) {
    parts.push({ type: 'groups', text: groups })
  }
  return parts
}
