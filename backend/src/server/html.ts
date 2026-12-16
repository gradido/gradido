// AI-GENERATED — not an architecture reference

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character])

/**
 * A line of the document. ⛔ Every value put into it is escaped here, for a text and for a
 * quoted attribute alike -- a username and a translated phrase as much as an address:
 * translateForLocale escapes nothing, and a French phrase carries an apostrophe.
 */
export const html = (pieces: TemplateStringsArray, ...values: (string | number)[]): string =>
  pieces.reduce((written, piece, index) => written + escapeHtml(String(values[index - 1])) + piece)
