// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { messageParts } from './ContributionMessage.logic'

describe('messageParts', () => {
  it('makes bold runs, also over a line break, and keeps two runs apart', () => {
    expect(messageParts('a **b\nc** d **e**', 'DIALOG')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', text: 'b\nc' },
      { type: 'text', text: ' d ' },
      { type: 'bold', text: 'e' },
    ])
  })

  it('takes markup for text', () => {
    expect(messageParts('<b>x</b>', 'DIALOG')).toEqual([{ type: 'text', text: '<b>x</b>' }])
  })

  it('makes links of addresses among the words', () => {
    expect(messageParts('see https://gradido.net/ and **http://x.de** then', 'DIALOG')).toEqual([
      { type: 'text', text: 'see ' },
      { type: 'link', text: 'https://gradido.net/' },
      { type: 'text', text: ' and **' },
      { type: 'link', text: 'http://x.de' },
      { type: 'text', text: '** then' },
    ])
  })

  it('leaves what ends the sentence out of a link', () => {
    expect(messageParts('Look at https://gradido.net/de/. Or https://x.de?', 'DIALOG')).toEqual([
      { type: 'text', text: 'Look at ' },
      { type: 'link', text: 'https://gradido.net/de/' },
      { type: 'text', text: '. Or ' },
      { type: 'link', text: 'https://x.de' },
      { type: 'text', text: '?' },
    ])
  })

  it('makes a file of a link to files, without the space around it', () => {
    const file = 'https://www.swisstransfer.com/d/7f3a9c2e-5b1d-4e8a-9c3f-2d6b8a1e4f70'
    expect(
      messageParts(`The **receipt**:\n\n${file}\n\nThank you! https://x.de`, 'DIALOG'),
    ).toEqual([
      { type: 'text', text: 'The ' },
      { type: 'bold', text: 'receipt' },
      { type: 'text', text: ':' },
      { type: 'file', text: file, service: 'SwissTransfer' },
      { type: 'text', text: 'Thank you! ' },
      { type: 'link', text: 'https://x.de' },
    ])
    expect(messageParts(file, 'MODERATOR')).toEqual([
      { type: 'file', text: file, service: 'SwissTransfer' },
    ])
  })

  it('puts the date of a change in front, its amount behind, as the server writes them', () => {
    expect(
      messageParts(
        'Thu Oct 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)\n---\nold --- memo\n---\n50.5',
        'HISTORY',
      ),
    ).toEqual([
      {
        type: 'date',
        text: 'Thu Oct 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)',
        date: new Date('2026-10-01T00:00:00.000Z'),
      },
      { type: 'text', text: 'old --- memo' },
      { type: 'amount', text: '50.5', amount: 50.5 },
    ])
  })

  it('keeps the dashes of words that hold them, and the amount the last part', () => {
    expect(
      messageParts('Thu Oct 01 2026 00:00:00 GMT+0000\n---\na\n---\nb\n---\n7', 'HISTORY'),
    ).toEqual([
      {
        type: 'date',
        text: 'Thu Oct 01 2026 00:00:00 GMT+0000',
        date: new Date('2026-10-01T00:00:00.000Z'),
      },
      { type: 'text', text: 'a\n---\nb' },
      { type: 'amount', text: '7', amount: 7 },
    ])
  })

  it('reads the groups behind the amount, none where the part is empty', () => {
    const record =
      'Thu Oct 01 2026 00:00:00 GMT+0000\n    ---\n    a\n---\nb\n    ---\n    7\n    ---\n    '
    const date = {
      type: 'date',
      text: 'Thu Oct 01 2026 00:00:00 GMT+0000',
      date: new Date('2026-10-01T00:00:00.000Z'),
    }
    expect(messageParts(`${record}#garden #kids`, 'HISTORY')).toEqual([
      date,
      { type: 'text', text: 'a\n---\nb' },
      { type: 'amount', text: '7', amount: 7 },
      { type: 'groups', text: '#garden #kids' },
    ])
    expect(messageParts(record, 'HISTORY')).toEqual([
      date,
      { type: 'text', text: 'a\n---\nb' },
      { type: 'amount', text: '7', amount: 7 },
      { type: 'groups', text: '' },
    ])
  })

  it('leaves a date or an amount of another form unread', () => {
    expect(messageParts('01/02/2024\n---\nx\n---\n0x10', 'HISTORY')).toEqual([
      { type: 'date', text: '01/02/2024', date: null },
      { type: 'text', text: 'x' },
      { type: 'amount', text: '0x10', amount: null },
    ])
  })

  it('shows a record of another shape, and the dashes of any other message, as they came', () => {
    expect(messageParts('a\n---\nb', 'HISTORY')).toEqual([{ type: 'text', text: 'a\n---\nb' }])
    expect(messageParts('a\n---\nb\n---\nc', 'DIALOG')).toEqual([
      { type: 'text', text: 'a\n---\nb\n---\nc' },
    ])
  })
})
