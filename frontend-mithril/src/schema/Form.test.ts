// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { FILE_LINK_MAX_CHARS } from 'shared/browser'
import * as v from 'valibot'
import { setLocale, t } from '@/i18n'
import {
  amountSchema,
  emailFieldSchema,
  fileLinkSchema,
  firstNameFieldSchema,
  lastNameFieldSchema,
  memoSchema,
  messageSchema,
  newPasswordSchema,
  requiredFieldSchema,
  subjectSchema,
  supportTicketTextSchema,
} from './Form'

/** What the schema says to `typed`: its value where it fits, else the sentences. */
function read(schema: v.GenericSchema, typed: string) {
  const result = v.safeParse(schema, typed)
  return result.success ? result.output : result.issues.map((issue) => issue.message)
}
/** The first sentence, of a value that does not fit. */
function firstOf(schema: v.GenericSchema, typed: string) {
  return v.safeParse(schema, typed).issues?.[0].message
}

describe('amountSchema', () => {
  const amount = amountSchema(1000)

  it('gives the amount out as a number, a comma taken as a point', () => {
    expect(read(amount, '12,5')).toBe(12.5)
    expect(read(amount, '0.01')).toBe(0.01)
    expect(read(amount, '1000')).toBe(1000)
    expect(read(amount, ',5')).toBe(0.5)
    expect(read(amount, ' 5, ')).toBe(5)
    expect(read(amount, '0,07')).toBe(0.07)
    expect(read(amount, '1,50')).toBe(1.5)
  })

  it('takes digits only for a number', () => {
    const noNumber = [
      'The amount should be a number between 0.01 and 1000 with at most two digits after the decimal point.',
    ]
    for (const typed of ['much', '1e3', '0x10', '1.2.3', ',', '-']) {
      expect(read(amount, typed)).toEqual(noNumber)
    }
  })

  it('says what is wrong with it', () => {
    expect(firstOf(amount, '')).toBe('The Amount field is required')
    expect(firstOf(amount, '   ')).toBe('The Amount field is required')
    expect(read(amount, '0')).toEqual(['The amount should be at least 0.01 in size.'])
    expect(firstOf(amount, '0,001')).toBe('The amount should be at least 0.01 in size.')
    expect(read(amount, '-5')).toEqual(['The amount should be at least 0.01 in size.'])
    expect(read(amount, '1000,01')).toEqual(['The amount should not be larger than 1000.'])
    // too large and too exact: the bound is named first
    expect(firstOf(amount, '1000,019')).toBe('The amount should not be larger than 1000.')
    expect(read(amount, '1.234')).toEqual([
      'The amount should contain a maximum of two decimal places.',
    ])
  })

  it('reads grouping where nothing else can be meant, and by the language where it can', async () => {
    // built anew in each language, as a form builds it with every draw
    const large = () => amountSchema(10_000_000)
    // in the language shown
    const decimals = () => [t('form.validation.amount.decimal-places')]
    // beside the other sign, several times, or with a space or an apostrophe: in every language
    for (const language of ['en', 'de', 'fr']) {
      await setLocale(language)
      expect(read(large(), '1.234,56')).toBe(1234.56)
      expect(read(large(), '1,234.56')).toBe(1234.56)
      expect(read(large(), '1.000.000')).toBe(1000000)
      expect(read(large(), '1,000,000')).toBe(1000000)
      expect(read(large(), '1 000')).toBe(1000)
      expect(read(large(), '1\u202f234,5')).toBe(1234.5)
      expect(read(large(), '1\u00a0000\u00a0000')).toBe(1000000)
      expect(read(large(), '1’000.50')).toBe(1000.5)
      // one or two digits behind the sign are decimals
      expect(read(large(), '1.5')).toBe(1.5)
      expect(read(large(), '1,50')).toBe(1.5)
      // no grouping that is none
      expect(typeof read(large(), '12.34.5')).toBe('object')
      expect(typeof read(large(), '1.2345,6')).toBe('object')
      expect(typeof read(large(), '1,234,56')).toBe('object')
      expect(typeof read(large(), '1 5')).toBe('object')
      // no thousandth is read as a one: a group does not start with 0
      expect(firstOf(large(), '0,001')).toBe(t('form.validation.amount.min', { min: 0.01 }))
      expect(firstOf(large(), '0.001')).toBe(t('form.validation.amount.min', { min: 0.01 }))
      expect(read(large(), '1000,019')).toEqual(decimals())
    }
    // one sign with three digits behind it: a thousand only as the language groups
    await setLocale('de')
    expect(read(large(), '1.000')).toBe(1000)
    expect(read(large(), '1,000')).toEqual(decimals())
    await setLocale('en')
    expect(read(large(), '1,000')).toBe(1000)
    expect(read(large(), '1.000')).toEqual(decimals())
    expect(read(large(), '1.500')).toEqual(decimals())
    // French and Russian group with a space: neither sign is a thousand there
    await setLocale('fr')
    expect(read(large(), '1.000')).toEqual(decimals())
    expect(read(large(), '1,000')).toEqual(decimals())
    await setLocale('en')
  })

  it('takes any positive amount without a bound, and says so of a word', () => {
    const unbounded = amountSchema(Number.POSITIVE_INFINITY)
    expect(read(unbounded, '1.000.000.000')).toBe(1_000_000_000)
    expect(firstOf(unbounded, 'abc')).not.toContain('Infinity')
  })

  it('speaks of hours where it is asked for hours', () => {
    expect(read(amountSchema(40, 'hours'), '41')).toEqual([
      'The hours should not be larger than 40.',
    ])
    expect(firstOf(amountSchema(40, 'hours'), '')).toBe('The Hours field is required')
  })
})

describe('the texts', () => {
  it('a memo has 5 to 512 characters', () => {
    expect(read(memoSchema(), 'Danke')).toBe('Danke')
    expect(firstOf(memoSchema(), '')).toBe('The message is required.')
    // blanks say nothing, and none around what is said is counted or sent
    expect(firstOf(memoSchema(), '      ')).toBe('The message is required.')
    expect(read(memoSchema(), '  Hi   ')).toEqual([
      'The message should be at least 5 characters long.',
    ])
    expect(read(memoSchema(), ' Danke ')).toBe('Danke')
    expect(firstOf(messageSchema(), '      ')).toBe('The message is required.')
    expect(typeof firstOf(subjectSchema(), '      ')).toBe('string')
    expect(read(memoSchema(), 'Hi')).toEqual(['The message should be at least 5 characters long.'])
    expect(read(memoSchema(), 'a'.repeat(513))).toEqual([
      'The message should not be longer than 512 characters.',
    ])
  })

  it('a message has 1 to 5000 characters', () => {
    expect(read(messageSchema(), '👍')).toBe('👍')
    expect(firstOf(messageSchema(), '')).toBe('The message is required.')
    expect(read(messageSchema(), 'a'.repeat(5001))).toEqual([
      'The message should not be longer than 5000 characters.',
    ])
  })

  it('a support request is trimmed, and counted in characters as they are seen', () => {
    expect(read(supportTicketTextSchema(), '  Hilfe!  ')).toBe('Hilfe!')
    expect(firstOf(supportTicketTextSchema(), '   ')).toBe('The message is required.')
    // four emoji are eight UTF-16 units
    expect(read(supportTicketTextSchema(), '👍👍👍👍')).toEqual([
      'The message should be at least 5 characters long.',
    ])
    expect(read(supportTicketTextSchema(), '👍👍👍👍👍')).toBe('👍👍👍👍👍')
  })

  it('a subject has 5 to 100 characters', () => {
    expect(read(subjectSchema(), 'Hilfe')).toBe('Hilfe')
    expect(firstOf(subjectSchema(), '')).toBe('The subject is required.')
    expect(read(subjectSchema(), 'a'.repeat(101))).toEqual([
      'The subject should not be longer than 100 characters.',
    ])
  })
})

describe('emailFieldSchema', () => {
  const email = emailFieldSchema()

  it('gives the address out trimmed and in lower case', () => {
    expect(read(email, ' Bibi@Bloxberg.de ')).toBe('bibi@bloxberg.de')
  })

  it('names the field in its sentences', () => {
    expect(firstOf(email, '')).toBe('The Email field is required')
    expect(read(email, 'bibi')).toEqual(['The Email field must be a valid email'])
  })

  // its sentences are text: built anew after the language changed, it speaks the new one
  it('speaks the language shown when it was built', async () => {
    await setLocale('de')
    try {
      expect(read(emailFieldSchema(), 'bibi')).toEqual([
        'E-Mail muss eine gültige E-Mail-Adresse sein',
      ])
    } finally {
      await setLocale('en')
    }
  })
})

describe('firstNameFieldSchema', () => {
  const firstName = firstNameFieldSchema()

  it('takes a name of the least length, as it is typed', () => {
    expect(read(firstName, 'Bib')).toBe('Bib')
  })

  it('says of an empty field that it is required, of a short name its least length', () => {
    expect(firstOf(firstName, '')).toBe('The Firstname field is required')
    expect(read(firstName, 'Bi')).toEqual(['The Firstname field must be at least 3 characters'])
  })

  it('takes no name longer than the server keeps', () => {
    expect(v.is(firstName, 'a'.repeat(255))).toBe(true)
    expect(read(firstName, 'a'.repeat(256))).toEqual([
      'The Firstname field must be at most 255 characters',
    ])
  })
})

describe('lastNameFieldSchema', () => {
  it('takes a last name of two characters, and names the field', () => {
    expect(read(lastNameFieldSchema(), 'Bi')).toBe('Bi')
    expect(read(lastNameFieldSchema(), 'B')).toEqual([
      'The Lastname field must be at least 2 characters',
    ])
    expect(read(lastNameFieldSchema(), 'a'.repeat(256))).toEqual([
      'The Lastname field must be at most 255 characters',
    ])
  })
})

describe('requiredFieldSchema', () => {
  it('takes whatever is typed, and names the field where nothing is', () => {
    expect(read(requiredFieldSchema('Password'), ' a b ')).toBe(' a b ')
    expect(read(requiredFieldSchema('Password'), '')).toEqual(['The Password field is required'])
  })
})

describe('newPasswordSchema', () => {
  it('takes a password that keeps every rule', () => {
    expect(read(newPasswordSchema(), 'Aa12345_')).toBe('Aa12345_')
  })

  it('names every rule a password breaks', () => {
    expect(read(newPasswordSchema(), 'a b')).toEqual([
      'One uppercase letter required.',
      'One number required.',
      '8 characters minimum.',
      'One special character required (e.g. _ or ä)',
      'No white spaces and tabs',
    ])
  })
})
describe('fileLinkSchema', () => {
  it('takes an address of the web without the space around it, or nothing', () => {
    expect(read(fileLinkSchema(), ' https://www.swisstransfer.com/d/7f3a ')).toBe(
      'https://www.swisstransfer.com/d/7f3a',
    )
    expect(read(fileLinkSchema(), '')).toBe('')
    expect(read(fileLinkSchema(), '  ')).toBe('')
  })

  it('takes none longer than the server keeps', () => {
    const longest = 'https://x.de/'.padEnd(FILE_LINK_MAX_CHARS, 'a')
    expect(read(fileLinkSchema(), longest)).toBe(longest)
    expect(read(fileLinkSchema(), `${longest}a`)).toEqual([
      t('form.validation.memo.max', { max: FILE_LINK_MAX_CHARS }),
    ])
  })

  it('takes no words, no other scheme and no two addresses', () => {
    for (const typed of ['my file', 'http://x.de', 'https://', 'https://x.de https://y.de']) {
      expect(read(fileLinkSchema(), typed)).toEqual([t('form.validation.fileLink')])
    }
  })
})
