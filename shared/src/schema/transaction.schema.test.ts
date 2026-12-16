// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import {
  memoSchemaWithMessages,
  redeemCodeSchema,
  storedMemoSchema,
  subjectSchemaWithMessages,
} from './transaction.schema'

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

describe('memoSchemaWithMessages', () => {
  it('takes a memo of 5 to 512 characters, without the blanks around it', () => {
    const memo = memoSchemaWithMessages({ tooShort: 'zu kurz' })
    expect(v.parse(memo, ' Danke ')).toBe('Danke')
    expect(v.safeParse(memo, '  Hi  ').issues?.map(({ message }) => message)).toEqual(['zu kurz'])
    expect(v.is(memo, 'a'.repeat(513))).toBe(false)
  })
})

describe('storedMemoSchema', () => {
  // older transactions carry shorter memos, and a memo that is read stays as it is
  it('takes a short memo as it is', () => {
    expect(v.parse(storedMemoSchema, ' Hi ')).toBe(' Hi ')
  })
})

describe('subjectSchemaWithMessages', () => {
  it('takes a subject of 5 to 100 characters', () => {
    const subject = subjectSchemaWithMessages()
    expect(v.parse(subject, ' Hilfe ')).toBe('Hilfe')
    expect(v.is(subject, 'Hi')).toBe(false)
    expect(v.is(subject, 'a'.repeat(101))).toBe(false)
  })
})
