// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import * as v from 'valibot'
import {
  contributionsParameterSchema,
  supportTicketsPageSchema,
  timezoneParameterSchema,
  transactionListParameterSchema,
} from './api.schema'

describe('supportTicketsPageSchema', () => {
  it('takes a page from the first on, of at most 25 requests, also as query text', () => {
    expect(v.parse(supportTicketsPageSchema, { currentPage: '2', pageSize: '25' })).toEqual({
      currentPage: 2,
      pageSize: 25,
    })
    for (const refused of [
      { currentPage: 0, pageSize: 25 },
      { currentPage: 1, pageSize: 26 },
      { currentPage: 1, pageSize: 0 },
    ]) {
      expect(v.safeParse(supportTicketsPageSchema, refused).success).toBe(false)
    }
  })
})

describe('contributionsParameterSchema', () => {
  it('reads the page and whether the groups are asked for from the query text', () => {
    expect(
      v.parse(contributionsParameterSchema, {
        currentPage: '1',
        pageSize: '25',
        query: 'Beete',
        withGroups: 'true',
      }),
    ).toEqual({ currentPage: 1, pageSize: 25, query: 'Beete', withGroups: true })
    expect(
      v.parse(contributionsParameterSchema, { currentPage: '1', pageSize: '25' }).withGroups,
    ).toBeUndefined()
  })
})

describe('timezoneParameterSchema', () => {
  it('takes an offset of at most 27 hours either way', () => {
    expect(v.parse(timezoneParameterSchema, { timezoneOffset: '-60' })).toEqual({
      timezoneOffset: -60,
    })
    expect(v.safeParse(timezoneParameterSchema, { timezoneOffset: '1621' }).success).toBe(false)
    expect(v.safeParse(timezoneParameterSchema, { timezoneOffset: '1.5' }).success).toBe(false)
  })
})

describe('transactionListParameterSchema', () => {
  const PETER = '3c4b8d2e-6f1a-4b7c-9d2e-1f0a5b6c7d8e'

  it('takes a page whose offset still fits an unsigned 32-bit integer, filtered or not', () => {
    // offset 4294967200
    for (const filter of [{}, { counterpartyGradidoId: PETER }]) {
      expect(
        v.safeParse(transactionListParameterSchema, {
          currentPage: '42949673',
          pageSize: '100',
          ...filter,
        }).success,
      ).toBe(true)
      expect(
        v.safeParse(transactionListParameterSchema, {
          currentPage: '42949674',
          pageSize: '100',
          ...filter,
        }).success,
      ).toBe(false)
    }
  })
})
