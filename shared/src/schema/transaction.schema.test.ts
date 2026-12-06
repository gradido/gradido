// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { redeemCodeSchema } from './transaction.schema'

describe('redeemCodeSchema', () => {
  it("takes a transaction link's code, and a contribution link's", () => {
    for (const code of ['0123456789abcdef0123c0de', 'CL-0123456789abcdef0123c0de']) {
      expect(v.is(redeemCodeSchema, code)).toBe(true)
    }
  })

  it('refuses what no link has as its code', () => {
    for (const code of [
      '',
      'c0de',
      '0123456789abcdef0123c0de0',
      '0123456789ABCDEF0123C0DE',
      'cl-0123456789abcdef0123c0de',
      'DK-0123456789abcdef0123c0de',
      '0123456789abcdef0123c0d/',
    ]) {
      expect(v.is(redeemCodeSchema, code), code).toBe(false)
    }
  })
})
