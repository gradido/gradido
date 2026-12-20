// AI-GENERATED — not an architecture reference
import { formatTypedNumber } from '@frontend/utils/numberFormat'
import * as v from 'valibot'

/** The keys that join two numbers, as they are calculated with, and as they are shown. */
export const OPERATOR_SIGNS = { '+': '+', '-': '−', '*': '×', '/': '÷' }
export type Operator = keyof typeof OPERATOR_SIGNS

export const calculationSchema = v.object({
  /** numbers (with a point) and operators, a space between: `12.5 + 3 * ` */
  expression: v.string(),
  /** the expression is what a key has worked out, not what was typed: gone with the next key */
  result: v.optional(v.picklist(['payment', 'dankBar'])),
})
export type Calculation = v.InferOutput<typeof calculationSchema>

export const EMPTY_CALCULATION: Calculation = { expression: '' }

// Each key gives the calculation after it, undefined where it does not fit.

export function withDigit({ expression, result }: Calculation, digit: number) {
  // after a result the next number begins anew
  const typed = result ? '' : expression
  const number = currentNumber(typed)
  // a currency has two decimals
  if (/\.\d\d$/.test(number)) {
    return undefined
  }
  const before = typed.slice(0, typed.length - number.length)
  return { expression: before + `${number}${digit}`.replace(/^0+(?=\d)/, '') }
}

export function withSeparator({ expression, result }: Calculation) {
  const typed = result ? '' : expression
  const number = currentNumber(typed)
  return number.includes('.') ? undefined : { expression: `${typed}${number ? '' : '0'}.` }
}

/** Carries on with a result. */
export function withOperator({ expression }: Calculation, operator: Operator) {
  return /\d$/.test(expression) ? { expression: `${expression} ${operator} ` } : undefined
}

export function withoutLast({ expression }: Calculation) {
  return expression
    ? { expression: expression.slice(0, expression.endsWith(' ') ? -3 : -1) }
    : undefined
}

/** Puts what the expression comes to, as a sum of money, in its place. */
export function calculated(
  { expression }: Calculation,
  result: NonNullable<Calculation['result']>,
): Calculation | undefined {
  const value = evaluate(expression)
  return Number.isFinite(value) ? { expression: value.toFixed(2), result } : undefined
}

function currentNumber(expression: string) {
  return expression.slice(expression.lastIndexOf(' ') + 1)
}

/** NaN or infinite for what is no calculation (`5 + `) or has no answer (`5 / 0`). */
export function evaluate(expression: string) {
  const [first, ...rest] = expression.split(' ')
  // what is multiplied and divided is one term; the terms are added up
  const terms = [Number.parseFloat(first)]
  for (let i = 0; i < rest.length; i += 2) {
    const value = Number.parseFloat(rest[i + 1])
    switch (rest[i]) {
      case '+':
        terms.push(value)
        break
      case '-':
        terms.push(-value)
        break
      case '*':
        terms[terms.length - 1] *= value
        break
      case '/':
        terms[terms.length - 1] /= value
        break
    }
  }
  return terms.reduce((sum, term) => sum + term)
}

/** The expression as it is read in `locale`, each number just as far as it is typed. */
export function formatExpression(expression: string, locale: string) {
  return expression
    .split(' ')
    .map((part) =>
      part in OPERATOR_SIGNS ? OPERATOR_SIGNS[part as Operator] : formatTypedNumber(part, locale),
    )
    .join(' ')
}

/**
 * What of `total` is paid in the local currency, and what is thanked in Gradido: `percent` of it,
 * at `factor` of the currency to one Gradido. In whole cents, as both are shown and handed over.
 */
export function paymentOf(total: number, { percent, factor }: { percent: number; factor: number }) {
  const fiat = toCents((total * (100 - percent)) / 100)
  // of what is left in whole cents: each rounded for itself, 0.05 would become 0.03 and 0.03
  return { fiat, gdd: toCents((total - fiat) / factor) }
}

function toCents(value: number) {
  return Number(value.toFixed(2))
}

/**
 * What one DankBar, paper money issued at the start of the year, is worth in Gradido on the day
 * of `now`: it decays by the day.
 */
export function dankBarInGdd(now = new Date()) {
  const year = now.getFullYear()
  // the days of the calendar, whatever the clocks were set to in between
  const days =
    (Date.UTC(year, now.getMonth(), now.getDate()) - Date.UTC(year, 0, 1)) / (24 * 60 * 60 * 1000)
  return 0.998098 ** days
}
