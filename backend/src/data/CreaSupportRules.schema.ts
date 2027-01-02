// AI-GENERATED — not an architecture reference
import { CREA_SUPPORT_RULES_MAX_CHARS } from 'shared'
import * as v from 'valibot'

/** The rules as an administrator saves them; an empty text takes them away. */
export const creaSupportRulesSchema = v.object({
  text: v.pipe(
    v.string(),
    v.maxLength(CREA_SUPPORT_RULES_MAX_CHARS, 'CREA_SUPPORT_RULES_TOO_LONG'),
  ),
  // the id of the rules they replace, 0 for none
  basedOn: v.pipe(v.number(), v.integer(), v.minValue(0)),
})
