// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { cardIdInAddressSchema } from './ThankYouCard'

describe("a card's id in the address", () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', 2147483647],
  ])('is a whole number above 0, up to the largest Int: %p', (named, id) => {
    expect(v.parse(cardIdInAddressSchema, named)).toBe(id)
  })

  it.each(['0', '-1', '1.5', '1e3', 'abc', '', '2147483648', '9999999999', '12345678901'])(
    'is not %p',
    (named) => {
      expect(v.is(cardIdInAddressSchema, named)).toBe(false)
    },
  )

  it('is not missing', () => {
    expect(v.is(cardIdInAddressSchema, undefined)).toBe(false)
  })
})
