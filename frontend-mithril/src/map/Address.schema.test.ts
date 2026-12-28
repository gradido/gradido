// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { addressesSchema } from './Address.schema'

// what the GMS answered on 2026-09-13, less the fields the wallet does not read
const PFARRWEG = {
  name: 'Pfarrweg',
  number: '2',
  postcode: '74653',
  city: 'Künzelsau',
  lat: 49.2816472,
  lon: 9.7405781,
}

describe('addressesSchema', () => {
  it('reads an address with its position and its label', () => {
    expect(v.parse(addressesSchema, [PFARRWEG])).toEqual([
      { lat: 49.2816472, lng: 9.7405781, label: 'Pfarrweg 2, 74653 Künzelsau' },
    ])
  })

  it('leaves out an address without a position', () => {
    expect(v.parse(addressesSchema, [{ ...PFARRWEG, lat: null, lon: null }])).toEqual([])
  })

  it.each([
    ['a town once', { name: 'Künzelsau', number: null }, '74653 Künzelsau'],
    ['a district before its town', { name: 'Altstadt', number: null }, 'Altstadt, 74653 Künzelsau'],
    ['a street that is named as its town', { name: 'Künzelsau' }, 'Künzelsau 2, 74653 Künzelsau'],
    ['what is there', { name: null, number: null, city: null }, '74653'],
  ])('names %s', (_what, changed, label) => {
    expect(v.parse(addressesSchema, [{ ...PFARRWEG, ...changed }])[0].label).toBe(label)
  })
})
