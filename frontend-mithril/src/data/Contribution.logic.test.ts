// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import {
  contributionDay,
  contributionDraft,
  dateInputValue,
  earliestContributionDate,
  hoursOf,
  monthKey,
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

describe('monthKey and contributionDay', () => {
  it('write a month from 0 as YYYY-MM', () => {
    expect(monthKey(2026, 0)).toBe('2026-01')
    expect(monthKey(2026, 10)).toBe('2026-11')
  })

  it('read the day the server sent at midnight UTC, whatever the time zone', () => {
    expect(contributionDay(new Date('2026-11-01T00:00:00.000Z'))).toBe('2026-11-01')
  })
})

describe('contributionDraft', () => {
  it('fills the fields from a contribution, its day in UTC and its hours to two places', () => {
    expect(
      contributionDraft({
        contributionDate: new Date('2026-11-01T00:00:00.000Z'),
        memo: 'Beete gejätet',
        amount: 25,
      }),
    ).toEqual({ date: '2026-11-01', memo: 'Beete gejätet', hours: '1.25', fileLink: '' })
  })

  it('leaves them empty for a new one', () => {
    expect(contributionDraft()).toEqual({ date: '', memo: '', hours: '', fileLink: '' })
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
