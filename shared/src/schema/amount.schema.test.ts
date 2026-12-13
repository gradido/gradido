import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import { amountSchemaWithMessages } from './amount.schema'

const messagesOf = (schema: v.GenericSchema, typed: string) =>
  v.safeParse(schema, typed).issues?.map(({ message }) => message)

describe('amountSchemaWithMessages', () => {
  it('gives the typed amount out as a number', () => {
    expect(v.parse(amountSchemaWithMessages(1000, 'en'), ' 12,5 ')).toBe(12.5)
  })

  it('reads a single grouping sign as the language groups', () => {
    expect(v.parse(amountSchemaWithMessages(10_000, 'de'), '1.000')).toBe(1000)
    expect(v.parse(amountSchemaWithMessages(10_000, 'en'), '1,000')).toBe(1000)
    expect(v.is(amountSchemaWithMessages(10_000, 'en'), '1.000')).toBe(false)
  })

  it('says what is wrong in the sentences it is given', () => {
    const amount = amountSchemaWithMessages(100, 'en', {
      tooSmall: 'zu klein',
      tooLarge: 'zu groß',
    })
    expect(messagesOf(amount, '0')).toEqual(['zu klein'])
    expect(messagesOf(amount, '101')).toEqual(['zu groß'])
  })
})
