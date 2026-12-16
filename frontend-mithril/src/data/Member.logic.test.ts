// AI-GENERATED — not an architecture reference
import { expect, it } from 'bun:test'
import { BIBI, member } from '../../test/member'
import { confirmationDeadline } from './Member.logic'

it('gives an unconfirmed address 24 hours from the account on', () => {
  const unconfirmed = {
    ...member(BIBI),
    emailChecked: false,
    createdAt: '2026-11-07T10:00:00.000Z',
  }
  expect(confirmationDeadline(unconfirmed)?.toISOString()).toBe('2026-11-08T10:00:00.000Z')
})

it('has no deadline for a confirmed address', () => {
  expect(confirmationDeadline(member(BIBI))).toBeNull()
})
