// AI-GENERATED — not an architecture reference
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { setLocale } from '@/i18n'
import type { TransactionLink } from '@/schema'
import { linkMailHref, linkText } from './TransactionLink.logic'

const LINK: TransactionLink = {
  id: 1,
  amount: 1012.5,
  holdAvailableAmount: 1013,
  memo: 'Für die Kirschen',
  link: 'http://localhost/redeem/CODE1',
  validUntil: new Date('2027-01-03T10:00:00Z'),
  greeting: null,
}

beforeEach(() => setLocale('de'))
afterEach(() => setLocale('en'))

describe('the text of a link', () => {
  it('says the amount as it was typed, and the link on a line of its own', () => {
    expect(linkText(LINK, 'bibi')).toBe(
      [
        'bibi dankt Dir mit 1012,5 Gradido:',
        '„Für die Kirschen“',
        'Magst Du den Dank annehmen?',
        'http://localhost/redeem/CODE1',
        'Keine Eile. Er wartet bis zum 3.1.2027 auf Dich.',
      ].join('\n'),
    )
  })
})

describe('the text of a greeting', () => {
  const GREETING = { motif: 'bouquet', line: 'Danke!', recipientName: 'Mona', hasPicture: false }

  it('names whom it is for, leaves its words to the card', () => {
    expect(linkText({ ...LINK, greeting: GREETING }, 'bibi')).toBe(
      [
        'Mona, ich habe einen Dank-Gruß für Dich:',
        'http://localhost/redeem/CODE1',
        'Keine Eile. Er wartet bis zum 3.1.2027 auf Dich.',
      ].join('\n'),
    )
    expect(
      linkText({ ...LINK, greeting: { ...GREETING, recipientName: null } }, 'bibi'),
    ).toStartWith('Ich habe einen Dank-Gruß für Dich:\n')
  })

  it('goes out under its own subject', () => {
    expect(linkMailHref({ ...LINK, greeting: GREETING }, 'bibi')).toStartWith(
      `mailto:?subject=${encodeURIComponent('Ein Dank-Gruß von bibi')}&body=`,
    )
  })
})

describe('the mail of a link', () => {
  it('carries subject and text, the lines as CRLF', () => {
    const href = linkMailHref(LINK, 'bibi')
    expect(href).toStartWith(`mailto:?subject=${encodeURIComponent('Ein Dank von bibi')}&body=`)
    expect(decodeURIComponent(href)).toContain('\r\nhttp://localhost/redeem/CODE1\r\n')
  })

  it('goes to the address where one is known, its signs of an address escaped', () => {
    expect(linkMailHref(LINK, 'bibi', 'mona+blumen@example.org')).toStartWith(
      'mailto:mona+blumen@example.org?subject=',
    )
    expect(linkMailHref(LINK, 'bibi', 'a&b@example.org')).toStartWith('mailto:a%26b@example.org?')
  })

  it('writes every line break of the memo as one CRLF', () => {
    const href = decodeURIComponent(linkMailHref({ ...LINK, memo: 'a\r\nb\rc\nd' }, 'bibi'))
    expect(href).toContain('a\r\nb\r\nc\r\nd')
  })

  it('leaves the memo out where the mail program would cut the link', () => {
    const href = decodeURIComponent(linkMailHref({ ...LINK, memo: 'ж'.repeat(400) }, 'bibi'))
    expect(href).not.toContain('ж')
    expect(href).toContain('http://localhost/redeem/CODE1')
  })

  it('takes a memo that ends on half an emoji', () => {
    expect(() => linkMailHref({ ...LINK, memo: 'Danke \uD83D' }, 'bibi')).not.toThrow()
  })
})
