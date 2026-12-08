import * as v from 'valibot'
import { AMOUNT_MIN } from '../const/constants'

/** A whole number in groups of three: `1.234.567` with `.` as `sign`. No group starts it with 0. */
const grouped = (sign: string) => new RegExp(`^-?[1-9]\\d{0,2}(\\${sign}\\d{3})+$`)

/**
 * `typed` as JavaScript writes a number: a point as its decimal sign, no grouping. What is no
 * amount comes back with a sign too many, and is told so by the rule after.
 *
 * A comma and a point are both taken as the decimal sign, in every language. They group where
 * nothing else can be meant: beside the other one (`1.234,56`, `1,234.56`, the last is the
 * decimal sign), or several times (`1.000.000`). One sign with three digits behind it can be
 * a thousand or three decimals: a thousand where it is the grouping sign of `locale`
 * (`1.000` in German, `1,000` in English), else three decimals, which the amount's rule
 * refuses -- no amount is guessed.
 */
function ungrouped(typed: string, locale: string) {
  // a space or an apostrophe before three digits only ever groups (French, Russian, Swiss)
  // (no looking behind: Safari before 16.4 refuses the whole file for it)
  const text = typed.replace(/(\d)[\s'’](?=\d{3}(?!\d))/g, '$1')
  const signs: string[] = text.match(/[.,]/g) ?? []
  // not `at(-1)`: the dlt-connector compiles shared for ES2021
  const last: string | undefined = signs[signs.length - 1]
  const other = signs.find((sign) => sign !== last)
  if (last && other && signs.indexOf(last) === signs.length - 1) {
    const whole = text.slice(0, text.lastIndexOf(last))
    if (grouped(other).test(whole)) {
      return `${whole.replaceAll(other, '')}.${text.slice(whole.length + 1)}`
    }
  } else if (last && !other && grouped(last).test(text)) {
    const groupSign = new Intl.NumberFormat(locale)
      .formatToParts(10000)
      .find((part) => part.type === 'group')?.value
    if (signs.length > 1 || last === groupSign) {
      return text.replaceAll(last, '')
    }
  }
  return text.replace(',', '.')
}

/**
 * An amount as a member types it in the language `locale`, given out as a number: from
 * AMOUNT_MIN to `max`, with two decimals at most, written with a comma or a point and with or
 * without grouping (`ungrouped`; `,5` is 0.5, `1.000` in German a thousand). Digits only: `1e3`
 * and `0x10`, which JavaScript reads as numbers, are none here. A form passes its own sentences.
 */
export function amountSchemaWithMessages(
  max: number,
  locale: string,
  messages: {
    required?: string
    noNumber?: string
    tooSmall?: string
    tooLarge?: string
    decimals?: string
  } = {},
) {
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(messages.required ?? 'The amount is required'),
    v.transform((typed) => ungrouped(typed, locale)),
    // with a minus, so that an amount below zero is told its least, not that it is no number
    v.regex(/^-?(\d+\.?\d*|\.\d+)$/, messages.noNumber ?? 'The amount is no number'),
    // not reached by what is no number: valibot transforms only what passed so far. The
    // decimals are counted as typed: `1.000` is not 1
    v.transform((text) => ({ amount: Number(text), decimals: text.split('.')[1]?.length ?? 0 })),
    v.check(({ amount }) => amount >= AMOUNT_MIN, messages.tooSmall ?? 'The amount is too small'),
    v.check(({ amount }) => amount <= max, messages.tooLarge ?? 'The amount is too large'),
    // after the bounds: an amount too large is told so first
    v.check(
      ({ decimals }) => decimals <= 2,
      messages.decimals ?? 'The amount has more than two decimals',
    ),
    v.transform(({ amount }) => amount),
  )
}
