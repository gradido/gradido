// AI-GENERATED — not an architecture reference

/**
 * Declares Open Sans, the font of the printed starting-bonus cheque. The wallet's stylesheet
 * declares it; the admin's pages do not know the family, and `printFontReady` (shared/browser),
 * which the cheque waits for, can only fetch a family the page declares.
 *
 * - The declaration is a copy of the wallet's (assets/fonts/open-sans/open-sans.css, kept
 *   byte-identical by printFont.test.ts). Its addresses are /fonts/open-sans/..., the files
 *   the wallet serves from its root -- where the cheque fetches its pictures as well.
 * - ⛔ Imported with `?raw` and hung in as a <style>, not imported as a stylesheet: vite cannot
 *   resolve those addresses in the admin (base '/admin/', no public folder) and warns once
 *   per file. As text it arrives unchanged.
 * - Declared once, and only when somebody draws a cheque. A declared face costs nothing until
 *   a text uses it, but two declarations of one family fetch every file twice.
 * - ⛔ Declared BEFORE the cheque is drawn: for a family that is not declared,
 *   `document.fonts.load()` answers with an empty list and no error, and the cheque would be
 *   drawn in the fallback without anybody noticing.
 */

import declaration from '../assets/fonts/open-sans/open-sans.css?raw'

const STYLE_ID = 'print-font-open-sans'

export function declarePrintFont(): void {
  if (document.getElementById(STYLE_ID)) {
    return
  }
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = declaration
  document.head.appendChild(style)
}
