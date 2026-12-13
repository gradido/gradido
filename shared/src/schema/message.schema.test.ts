import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { MESSAGE_MAX_CHARS, SUPPORT_TICKET_TEXT_MIN_CHARS } from '../const/constants'
import { messageSchemaWithMessages, supportTicketTextSchemaWithMessages } from './message.schema'

const BLOSSOM = '🌸'
const messagesOf = (schema: v.GenericSchema, typed: string) =>
  v.safeParse(schema, typed).issues?.map(({ message }) => message)

describe('messageSchemaWithMessages', () => {
  const message = messageSchemaWithMessages({ required: 'leer', tooLong: 'zu lang' })

  it('takes a short answer without the blanks around it', () => {
    expect(v.parse(message, '  Ja ')).toBe('Ja')
  })

  it('says what is wrong in the sentences it is given', () => {
    expect(messagesOf(message, '   ')?.[0]).toBe('leer')
    expect(messagesOf(message, 'x'.repeat(MESSAGE_MAX_CHARS + 1))).toEqual(['zu lang'])
  })

  it('counts an emoji as one character', () => {
    expect(v.is(message, BLOSSOM.repeat(MESSAGE_MAX_CHARS))).toBe(true)
  })
})

describe('supportTicketTextSchemaWithMessages', () => {
  const text = supportTicketTextSchemaWithMessages({ tooShort: 'zu kurz' })

  it('takes at least a few characters, an emoji counted as one', () => {
    expect(messagesOf(text, BLOSSOM.repeat(SUPPORT_TICKET_TEXT_MIN_CHARS - 1))).toEqual(['zu kurz'])
    expect(v.is(text, BLOSSOM.repeat(SUPPORT_TICKET_TEXT_MIN_CHARS))).toBe(true)
  })
})
