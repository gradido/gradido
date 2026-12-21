// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { cardIdInAddressSchema } from './ThankYouCard'

describe("a card's id in the address", () => {
  it('is a whole number above 0', () => {
    expect(v.parse(cardIdInAddressSchema, '42')).toBe(42)
  })

  it.each(['0', '-1', '1.5', '1e3', 'abc', '', '9999999999'])('is not %p', (named) => {
    expect(v.is(cardIdInAddressSchema, named)).toBe(false)
  })

  it('is not missing', () => {
    expect(v.is(cardIdInAddressSchema, undefined)).toBe(false)
  })
})
