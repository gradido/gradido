import { describe, expect, it } from 'bun:test'
import { inspect } from 'node:util'
import { v4 as uuidv4, validate, version } from 'uuid'
import * as v from 'valibot'
import { uuidSchema, uuidv4Schema } from '../schema/base.schema'
import { Uuid } from './Uuid'

const text = '019e347c-540a-73d2-9886-7fece00d5a2e'
const bytes = Buffer.from('019e347c540a73d298867fece00d5a2e', 'hex')

describe('Uuid', () => {
  it('reads the string form, any case, into its bytes', () => {
    expect(Uuid.fromString(text)?.bytes).toEqual(new Uint8Array(bytes))
    expect(Uuid.fromString(text.toUpperCase())?.bytes).toEqual(new Uint8Array(bytes))
  })

  it('writes the bytes as the lowercase string form', () => {
    expect(Uuid.fromBytes(bytes).toString()).toBe(text)
    expect(`${Uuid.fromBytes(bytes)}`).toBe(text)
    expect(JSON.stringify({ id: Uuid.fromBytes(bytes) })).toBe(`{"id":"${text}"}`)
    expect(inspect(Uuid.fromBytes(bytes))).toBe(`Uuid(${text})`)
  })

  it('round-trips random uuids the npm uuid package makes', () => {
    for (let i = 0; i < 100; i++) {
      const s = uuidv4()
      expect(Uuid.parse(s).toString()).toBe(s)
    }
  })

  it.each([
    ['empty', ''],
    ['too long', `${text}0`],
    ['too short', text.slice(1)],
    ['dash moved', `${text.slice(0, 8)}0${text.slice(9)}`],
    ['no hex digit', text.replace('a', 'g')],
    ['char code above 127', text.replace('a', 'ä')],
    ['no dashes', `${text.replace(/-/g, '')}0000`],
  ])('refuses a string that is no uuid: %s', (_, s) => {
    expect(Uuid.fromString(s)).toBeNull()
    expect(() => Uuid.parse(s)).toThrow(TypeError)
  })

  it('refuses a buffer of another size', () => {
    expect(() => Uuid.fromBytes(Buffer.alloc(15))).toThrow(TypeError)
  })

  it('makes version 4 uuids', () => {
    const uuid = Uuid.v4()
    expect(uuid.isV4()).toBe(true)
    expect(validate(uuid.toString()) && version(uuid.toString())).toBe(4)
    expect(Uuid.v4().equals(uuid)).toBe(false)
    expect(Uuid.fromString(text)?.isV4()).toBe(false)
  })

  it('compares by the bytes', () => {
    const a = Uuid.parse('00000000-0000-4000-8000-000000000001')
    const b = Uuid.parse('00000000-0000-4000-8000-000000000002')
    expect(a.equals(Uuid.parse(a.toString()))).toBe(true)
    expect(a.equals(b)).toBe(false)
    expect(a.equals(null)).toBe(false)
    expect(a.compare(b)).toBe(-1)
    expect(b.compare(a)).toBe(1)
    expect(a.compare(Uuid.parse(a.toString()))).toBe(0)
    expect([b, a].sort((x, y) => x.compare(y))).toEqual([a, b])
  })

  it('has the nil uuid', () => {
    expect(Uuid.NIL.toString()).toBe('00000000-0000-0000-0000-000000000000')
    expect(Uuid.NIL.equals(Uuid.parse('00000000-0000-0000-0000-000000000000'))).toBe(true)
  })

  it('holds a Buffer as a plain Uint8Array, so toEqual sees only the bytes', () => {
    expect(Uuid.fromBytes(bytes).bytes.constructor).toBe(Uint8Array)
    expect(Uuid.fromBytes(bytes)).toEqual(Uuid.parse(text))
  })

  it('compares by the bytes', () => {
    const low = Uuid.parse('00000000-0000-4000-8000-000000000001')
    const high = Uuid.parse('00000000-0000-4000-8000-000000000002')
    expect(low.equals(Uuid.parse(low.toString()))).toBe(true)
    expect(low.equals(high)).toBe(false)
    expect(low.equals(null)).toBe(false)
    expect([high, low].sort((a, b) => a.compare(b))).toEqual([low, high])
    expect(low.compare(Uuid.parse(low.toString()))).toBe(0)
  })

  it('gives equal uuids the same key', () => {
    const set = new Set([Uuid.parse(text).key, Uuid.fromBytes(Buffer.from(bytes)).key])
    expect(set.size).toBe(1)
    expect(Uuid.v4().key).not.toBe(Uuid.parse(text).key)
  })

  it('formats itself as a binary literal for sqlstring', () => {
    expect(Uuid.fromBytes(bytes).toSqlString()).toBe("X'019e347c540a73d298867fece00d5a2e'")
  })
})

describe('uuidSchema', () => {
  it('parses a uuid into a Uuid', () => {
    expect(v.parse(uuidSchema, text).equals(Uuid.parse(text))).toBe(true)
  })
  it('takes a Uuid as it is', () => {
    const uuid = Uuid.parse(text)
    expect(v.parse(uuidSchema, uuid)).toBe(uuid)
  })
  it('refuses anything else', () => {
    expect(v.safeParse(uuidSchema, 'nope').success).toBe(false)
    expect(v.safeParse(uuidSchema, 5).success).toBe(false)
  })
})

describe('uuidv4Schema', () => {
  const v4 = uuidv4()
  it('parses a uuid v4, any case, into a Uuid', () => {
    expect(v.parse(uuidv4Schema, v4.toUpperCase()).toString()).toBe(v4)
  })
  it('takes a Uuid of version 4 as it is', () => {
    const uuid = Uuid.v4()
    expect(v.parse(uuidv4Schema, uuid)).toBe(uuid)
  })
  it('refuses another version, as text and as Uuid', () => {
    expect(v.safeParse(uuidv4Schema, text).success).toBe(false)
    expect(v.safeParse(uuidv4Schema, Uuid.parse(text)).success).toBe(false)
  })
})
