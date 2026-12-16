// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import {
  dateInputValue,
  earliestContributionDate,
  hoursOf,
  reassignedGroups,
} from './Contribution.logic'

describe('hoursOf', () => {
  it('reads an amount as hours of 20 GDD, to two places', () => {
    expect(hoursOf(40)).toBe(2)
    expect(hoursOf(25)).toBe(1.25)
    expect(hoursOf(0.1)).toBe(0.01)
  })
})

describe('earliestContributionDate', () => {
  it('is the first of last month, also across a new year', () => {
    expect(dateInputValue(earliestContributionDate(new Date(2026, 10, 27)))).toBe('2026-10-01')
    expect(dateInputValue(earliestContributionDate(new Date(2026, 0, 31)))).toBe('2025-12-01')
  })
})

describe('reassignedGroups', () => {
  it('reads the group before and after, an empty line for none', () => {
    expect(reassignedGroups('\ngarten')).toEqual(['', 'garten'])
  })

  it('is null for words of another shape', () => {
    expect(reassignedGroups('handed on')).toBeNull()
  })
})
