// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import {
  type Calculation,
  calculated,
  dankBarInGdd,
  EMPTY_CALCULATION,
  evaluate,
  formatExpression,
  type Operator,
  paymentOf,
  withDigit,
  withOperator,
  withoutLast,
  withSeparator,
} from './Calculator.logic'

/** The keys of the pad one after the other (`<` deletes); a refused one changes nothing. */
function typed(keys: string, from: Calculation = EMPTY_CALCULATION) {
  return [...keys].reduce<Calculation>((now, key) => {
    const next =
      key === '='
        ? calculated(now, 'payment')
        : key === '.'
          ? withSeparator(now)
          : key === '<'
            ? withoutLast(now)
            : /\d/.test(key)
              ? withDigit(now, Number(key))
              : withOperator(now, key as Operator)
    return next ?? now
  }, from)
}

describe('evaluate', () => {
  it.each([
    ['12', 12],
    ['1 + 2', 3],
    ['2 + 3 * 4', 14],
    ['10 - 4 / 2 - 1', 7],
    ['2 * 3 * 4', 24],
    ['-5.00 + 2', -3],
    ['5.', 5],
  ])('%s', (expression, value) => {
    expect(evaluate(expression)).toBe(value)
  })

  it.each(['', '5 + ', '5 / 0'])('has no answer to "%s"', (expression) => {
    expect(Number.isFinite(evaluate(expression))).toBe(false)
  })
})

describe('the keys', () => {
  it.each([
    ['05', '5'],
    ['0.5', '0.5'],
    ['.5', '0.5'],
    // a currency has two decimals, a number one separator
    ['1.234', '1.23'],
    ['1.2.3', '1.23'],
    ['1.23+4', '1.23 + 4'],
    ['+5', '5'],
    ['5+*3', '5 + 3'],
    ['5.+3', '5.3'],
    ['5+<', '5'],
    ['5+3<<', '5'],
    ['=', ''],
  ])('%s makes "%s"', (keys, expression) => {
    expect(typed(keys)).toEqual({ expression })
  })

  it('a digit after a result begins anew, an operator carries on from what is shown', () => {
    const result = typed('10/3=')
    expect(result).toEqual({ expression: '3.33', result: 'payment' })
    expect(typed('7', result)).toEqual({ expression: '7' })
    expect(typed('.', result)).toEqual({ expression: '0.' })
    expect(typed('*3=', result).expression).toBe('9.99')
    expect(typed('<', result)).toEqual({ expression: '3.3' })
  })
})

it('draws the expression in the language, as far as it is typed', () => {
  expect(formatExpression('1234.5 * 2 + ', 'de')).toBe('1.234,5 × 2 + ')
  expect(formatExpression('1234. - 0.50', 'en')).toBe('1,234. − 0.50')
  expect(formatExpression('', 'de')).toBe('')
})

it('splits a sum by the share and the purchasing power, to the cent', () => {
  expect(paymentOf(30, { percent: 50, factor: 1 })).toEqual({ fiat: 15, gdd: 15 })
  expect(paymentOf(100, { percent: 40, factor: 1.075 })).toEqual({ fiat: 60, gdd: 37.21 })
  expect(paymentOf(0.01, { percent: 10, factor: 1 }).gdd).toBe(0)
})

it('loses and adds no cent where a sum does not split evenly', () => {
  expect(paymentOf(0.05, { percent: 50, factor: 1 })).toEqual({ fiat: 0.03, gdd: 0.02 })
  for (let cents = 1; cents <= 2000; cents++) {
    for (const percent of [0, 1, 33, 50, 67, 99, 100]) {
      const { fiat, gdd } = paymentOf(cents / 100, { percent, factor: 1 })
      expect(Math.round(fiat * 100) + Math.round(gdd * 100)).toBe(cents)
    }
  }
})

it('lets a DankBar decay by the day of the year', () => {
  expect(dankBarInGdd(new Date(2026, 0, 1, 23))).toBe(1)
  expect(dankBarInGdd(new Date(2026, 0, 2))).toBe(0.998098)
  expect(dankBarInGdd(new Date(2026, 11, 31))).toBeCloseTo(0.998098 ** 364, 12)
})
