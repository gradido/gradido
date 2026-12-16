// AI-GENERATED — not an architecture reference
import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import '../../test/browserStub'
import * as v from 'valibot'
import { TabStore, TabStoreResult } from './TabStore'

const schema = v.object({ page: v.string() })
// as a page loaded anew makes it
const made = () => new TabStore('a-key', schema)

beforeEach(() => sessionStorage.clear())

describe('a value of the tab', () => {
  it('is null where none is kept, and is what was kept until it is forgotten', () => {
    const kept = made()
    expect(kept.state).toBeNull()
    expect(kept.set({ page: '/overview' })).toBe(TabStoreResult.succeed)
    expect(kept.state).toEqual({ page: '/overview' })
    // after a reload
    expect(made().state).toEqual({ page: '/overview' })
    expect(kept.set(null)).toBe(TabStoreResult.succeed)
    expect(kept.state).toBeNull()
    expect(sessionStorage.getItem('a-key')).toBeNull()
  })

  // a set that read `!value` forgot a 0 kept
  it('keeps 0 as a value', () => {
    const stamp = new TabStore('a-stamp', v.number())
    stamp.set(0)
    expect(new TabStore('a-stamp', v.number()).state).toBe(0)
  })

  it('keeps nothing the schema refuses, and leaves what was kept', () => {
    const kept = made()
    kept.set({ page: '/overview' })
    expect(kept.set({ page: 1 } as never)).toBe(TabStoreResult.invalid)
    expect(kept.state).toEqual({ page: '/overview' })
    expect(made().state).toEqual({ page: '/overview' })
  })

  it.each([
    ['of another schema', JSON.stringify({ page: 1 })],
    ['no JSON', 'no JSON'],
  ])('reads nothing where the storage holds a value %s', (_name, item) => {
    sessionStorage.setItem('a-key', item)
    expect(made().state).toBeNull()
  })

  it('holds the value for the page where the storage would not take it, and says so', () => {
    const kept = made()
    const full = spyOn(sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(kept.set({ page: '/overview' })).toBe(TabStoreResult.storeError)
    full.mockRestore()
    expect(kept.state).toEqual({ page: '/overview' })
  })
})
