import { describe, expect, it } from 'bun:test'
import { createSecretKey, generateKeyPairSync } from 'node:crypto'
import { v4 as npmUuidv4 } from 'uuid'
import * as v from 'valibot'
import { Duration } from '../data/Duration'
import { Uuid } from '../data/Uuid'
import {
  blankAsNull,
  emailSchema,
  emailSchemaWithMessages,
  jsonTextSchema,
  positiveIntegerSchema,
  positiveIntegerTextSchema,
  uint32Schema,
  uint64StringSchema,
  urlSchema,
  uuidSchema,
  uuidv4Schema,
  uuidv4StringSchema,
} from './base.schema'
import { durationSchema, hexBytesSchema, nodeCryptoKeyObjectSchema } from './node.schema'

describe('uuidSchema', () => {
  const uuid = Uuid.v4()

  it('takes the 16 bytes, as Buffer and as Uint8Array, as Uuid', () => {
    for (const bytes of [Buffer.from(uuid.bytes), new Uint8Array(uuid.bytes)]) {
      const parsed = v.parse(uuidSchema, bytes)
      expect(parsed).toBeInstanceOf(Uuid)
      expect(parsed.equals(uuid)).toBe(true)
    }
  })

  it('refuses bytes of another length and null, with one message', () => {
    for (const value of [Buffer.alloc(15), new Uint8Array(17), null]) {
      expect(v.safeParse(uuidSchema, value).issues?.map(({ message }) => message)).toEqual([
        'Invalid uuid',
      ])
    }
  })
})

describe('uuidv4Schema', () => {
  it('takes every uuid v4 the npm uuid package makes (40x)', () => {
    for (let i = 0; i < 40; i++) {
      expect(v.safeParse(uuidv4Schema, npmUuidv4()).success).toBe(true)
    }
  })

  it('refuses the bytes of another version', () => {
    expect(v.safeParse(uuidv4Schema, Uuid.NIL.bytes).success).toBe(false)
  })
})

describe('uuidv4StringSchema', () => {
  it('answers text in lower case', () => {
    const uuid = Uuid.v4()
    expect(v.parse(uuidv4StringSchema, uuid.toString().toUpperCase())).toBe(uuid.toString())
  })

  it('takes text only', () => {
    expect(v.safeParse(uuidv4StringSchema, Uuid.v4()).success).toBe(false)
  })

  it('refuses another version', () => {
    expect(v.safeParse(uuidv4StringSchema, '019e347c-540a-73d2-9886-7fece00d5a2e').success).toBe(
      false,
    )
  })
})

describe('hexBytes schema', () => {
  it('turns hex into the bytes it spells, whatever the case and with a prefix', () => {
    for (const input of ['a51ef8ac', 'A51EF8AC', '0xa51ef8ac', '0ha51ef8ac']) {
      expect(v.parse(hexBytesSchema, input)).toEqual(Buffer.from('a51ef8ac', 'hex'))
    }
  })

  it('refuses what Buffer.from would read wrong', () => {
    for (const input of ['a51ef8a', 'a51ef8ag', '', 'xyz', ' a51ef8ac']) {
      expect(v.safeParse(hexBytesSchema, input).success).toBe(false)
    }
  })

  it('composes with a length in bytes', () => {
    const key = v.pipe(hexBytesSchema, v.length(16))
    expect(v.safeParse(key, 'a51ef8ac7ef1abf162fb7a65261acd7a').success).toBe(true)
    expect(v.safeParse(key, 'a51ef8ac').success).toBe(false)
  })
})

describe('uint32 schema', () => {
  it('should validate uint32 (40x)', () => {
    for (let i = 0; i < 40; i++) {
      const uint32 = Math.floor(Math.random() * 4294967295)
      expect(v.safeParse(uint32Schema, uint32).success).toBeTruthy()
    }
  })
  it('should validate 2092352810', () => {
    expect(v.safeParse(uint32Schema, 2092352810).success).toBeTruthy()
  })
})

describe('uint64String schema', () => {
  it('takes decimal digits, up to 20 of them', () => {
    for (const code of ['0', '4711', '18446744073709551615']) {
      expect(v.safeParse(uint64StringSchema, code).success).toBeTruthy()
    }
  })
  // Whatever it lets through goes into BigInt(), which throws on anything but an integer
  // literal and reads a `0x` prefix as hex - and turns '' into 0n.
  it('refuses everything BigInt() would throw on or read differently', () => {
    for (const code of ['', '-', '-1', 'not valid', '0x1F', ' 12', '12 ', '+1', '1.5', '1e3']) {
      expect(v.safeParse(uint64StringSchema, code).success).toBeFalsy()
    }
    expect(v.safeParse(uint64StringSchema, '1'.repeat(21)).success).toBeFalsy()
  })
})

describe('email schema', () => {
  // trim, toLowerCase and the email check run in the order of the pipe: trimmed first, or an
  // address with a blank around it is refused before it would have been trimmed.
  it('trims and lowercases before it checks', () => {
    expect(v.parse(emailSchema, ' Bernd@Example.COM ')).toBe('bernd@example.com')
    expect(v.parse(emailSchema, 'bernd@example.com\t')).toBe('bernd@example.com')
  })

  it('refuses what is no address, blank or not', () => {
    expect(v.safeParse(emailSchema, ' bernd ').success).toBe(false)
    expect(v.safeParse(emailSchema, '   ').success).toBe(false)
  })

  it('test punny code', () => {
    expect(v.safeParse(emailSchema, 'kontakt@xn--mller-gmbh-feb.de').success).toBe(true)
  })

  it.each([
    'bernd@example.com',
    'bernd.das.brot@example.com',
    'bernd+gradido@example.com',
    'bernd_brot-1@example.com',
    "o'brien@example.com",
    'bernd@mail.example.co.uk',
    'bernd@t-online.de',
    'bernd@123.example.com',
    'b@e.de',
  ])('accepts %s', (email) => {
    expect(v.parse(emailSchema, email)).toBe(email)
  })

  it.each([
    ['no @', 'bernd.example.com'],
    ['two @', 'bernd@brot@example.com'],
    ['nothing before the @', '@example.com'],
    ['nothing after the @', 'bernd@'],
    ['a blank inside', 'bernd brot@example.com'],
    ['a blank in the domain', 'bernd@exam ple.com'],
    ['a domain that begins with a hyphen', 'bernd@-example.com'],
    ['a domain that ends with a hyphen', 'bernd@example-.com'],
    ['a domain that begins with a dot', 'bernd@.example.com'],
    ['a domain that ends with a dot', 'bernd@example.com.'],
    ['two dots in a row in the domain', 'bernd@example..com'],
    ['an umlaut in the domain that is not written as punycode', 'bernd@müller.de'],
    ['an umlaut before the @', 'jürgen@example.com'],
    ['a name and angle brackets around the address', 'Bernd <bernd@example.com>'],
    ['the empty string', ''],
  ])('refuses %s', (_what, email) => {
    expect(v.safeParse(emailSchema, email).success).toBe(false)
  })

  it.each([[null], [undefined], [7], [{}], [['bernd@example.com']]])(
    'refuses %p, which is no string',
    (value) => {
      expect(v.safeParse(emailSchema, value).success).toBe(false)
    },
  )

  // Two hyphens in a row are what punycode has, so the rule cannot refuse them elsewhere.
  it('accepts two hyphens in a row in the domain', () => {
    expect(v.safeParse(emailSchema, 'bernd@t--online.de').success).toBe(true)
  })

  // What rfcEmail lets through and zod's rule did not: said here so that it is no surprise.
  it('asks for no top-level domain, and takes dots anywhere before the @', () => {
    expect(v.safeParse(emailSchema, 'bernd@localhost').success).toBe(true)
    expect(v.safeParse(emailSchema, '.bernd..brot.@example.com').success).toBe(true)
  })

  it('names no address in its message', () => {
    const result = v.safeParse(emailSchema, 'bernd.example.com')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.issues[0].message).toBe('Invalid email')
    }
  })
  it('says first of an empty address that it is required, in the sentence it is given', () => {
    const email = emailSchemaWithMessages({ required: 'leer' })
    expect(v.safeParse(email, '   ').issues?.[0].message).toBe('leer')
  })
})

describe('blankAsNull', () => {
  const schema = blankAsNull(v.pipe(v.string(), v.minLength(3, 'too short')))

  it('takes a blank string as not given', () => {
    for (const blank of ['', ' ', '\t\n']) {
      expect(v.parse(schema, blank)).toBeNull()
    }
  })

  it('lets null and undefined through, as an optional field does', () => {
    expect(v.parse(schema, null)).toBeNull()
    expect(v.parse(schema, undefined)).toBeUndefined()
  })

  it('checks everything else with the schema, and its own message', () => {
    expect(v.parse(schema, 'abc')).toBe('abc')
    const result = v.safeParse(schema, 'ab')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.issues[0].message).toBe('too short')
    }
  })
})

describe('nodeCryptoKeyObject schema', () => {
  it('should accept secret, public and private key objects', () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    expect(
      v.safeParse(nodeCryptoKeyObjectSchema, createSecretKey(Buffer.from('secret'))).success,
    ).toBe(true)
    expect(v.safeParse(nodeCryptoKeyObjectSchema, publicKey).success).toBe(true)
    expect(v.safeParse(nodeCryptoKeyObjectSchema, privateKey).success).toBe(true)
  })

  it('should reject raw key material', () => {
    expect(v.safeParse(nodeCryptoKeyObjectSchema, 'secret').success).toBe(false)
    expect(v.safeParse(nodeCryptoKeyObjectSchema, Buffer.from('secret')).success).toBe(false)
    expect(v.safeParse(nodeCryptoKeyObjectSchema, undefined).success).toBe(false)
  })
})

describe('duration schema', () => {
  it('should accept a Duration instance', () => {
    const duration = Duration.minutes(10)
    expect(v.parse(durationSchema, duration)).toBe(duration)
  })

  it('should reject anything that is no Duration instance', () => {
    expect(v.safeParse(durationSchema, '10m').success).toBe(false)
    expect(v.safeParse(durationSchema, 600).success).toBe(false)
    expect(v.safeParse(durationSchema, 600n).success).toBe(false)
    expect(v.safeParse(durationSchema, undefined).success).toBe(false)
  })
})

describe('positiveInteger schema', () => {
  it('should accept positive integers', () => {
    expect(v.safeParse(positiveIntegerSchema, 1).success).toBe(true)
    expect(v.safeParse(positiveIntegerSchema, 1767268800).success).toBe(true)
  })

  it('should reject zero, negative numbers, fractions and non-numbers', () => {
    expect(v.safeParse(positiveIntegerSchema, 0).success).toBe(false)
    expect(v.safeParse(positiveIntegerSchema, -1).success).toBe(false)
    expect(v.safeParse(positiveIntegerSchema, 1.5).success).toBe(false)
    expect(v.safeParse(positiveIntegerSchema, '1').success).toBe(false)
    expect(v.safeParse(positiveIntegerSchema, Number.NaN).success).toBe(false)
  })
})

describe('urlSchema', () => {
  const base = 'https://community.example/'

  it('accepts a url of 255 bytes', () => {
    expect(v.safeParse(urlSchema, base.padEnd(255, 'a')).success).toBe(true)
  })

  // communities.url is a varchar(255), and the native AuthContext keeps 255 bytes
  it('rejects a url of 256 bytes, also when it is shorter in characters', () => {
    expect(v.safeParse(urlSchema, base.padEnd(256, 'a')).success).toBe(false)
    expect(v.safeParse(urlSchema, base.padEnd(254, 'a') + 'ä').success).toBe(false)
  })
})

describe('positiveIntegerTextSchema', () => {
  it('takes a positive integer as number or as the text of a query string', () => {
    expect(v.parse(positiveIntegerTextSchema, '3')).toBe(3)
    expect(v.parse(positiveIntegerTextSchema, 3)).toBe(3)
    for (const refused of ['0', '-1', '1.5', 'drei', '']) {
      expect(v.safeParse(positiveIntegerTextSchema, refused).success).toBe(false)
    }
  })
})

describe('jsonTextSchema', () => {
  it('takes what JSON writes as a text: a string, a Date, a Uuid', () => {
    for (const taken of [
      'Beete',
      new Date('2026-11-20T00:00:00.000Z'),
      Uuid.parse('6f1c4ad5-4e5b-4c2a-9a0e-3f3c6f6b8e11'),
    ]) {
      expect(v.is(jsonTextSchema, taken)).toBe(true)
    }
  })

  it('takes no number, no plain object and no null', () => {
    for (const refused of [3, {}, null]) {
      expect(v.safeParse(jsonTextSchema, refused).success).toBe(false)
    }
  })
})
