// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import { waitingLineOf } from './WaitingLine.logic'

describe('waitingLineOf', () => {
  it('takes each line of the start page', () => {
    expect(waitingLineOf('moderation')).toBe('moderation')
    expect(waitingLineOf('member')).toBe('member')
    expect(waitingLineOf('resubmission')).toBe('resubmission')
  })

  it('names none for an address without a line, or with one the pages do not know', () => {
    expect(waitingLineOf(undefined)).toBeNull()
    expect(waitingLineOf('')).toBeNull()
    expect(waitingLineOf('MEMBER')).toBeNull()
    // the same parameter twice in the address comes as a list
    expect(waitingLineOf(['member', 'member'])).toBeNull()
  })
})
