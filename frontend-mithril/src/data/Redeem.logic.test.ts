// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import type { MemberLink } from '@/schema'
import { greetingParts, redeemAddressIn, redeemState, waitedDays } from './Redeem.logic'

const NOW = new Date('2027-01-10T12:00:00Z')
const MONA = 'mona-id'

const LINK: MemberLink = {
  __typename: 'TransactionLink',
  amount: 20,
  memo: 'Danke',
  createdAt: new Date('2027-01-01T12:00:00Z'),
  validUntil: new Date('2027-01-15T12:00:00Z'),
  redeemedAt: null,
  deletedAt: null,
  senderUser: { gradidoID: MONA, alias: 'mona' },
  greeting: null,
  senderAvatar: null,
}

describe('redeemState', () => {
  it('asks a guest in and lets a member take it', () => {
    expect(redeemState(LINK, undefined, NOW)).toBe('guest')
    expect(redeemState(LINK, 'bibi-id', NOW)).toBe('member')
  })

  it('shows the sender their own link', () => {
    expect(redeemState(LINK, MONA, NOW)).toBe('own')
  })

  it('says a link ran out, to everybody', () => {
    const expired = { ...LINK, validUntil: new Date('2027-01-09T12:00:00Z') }
    expect(redeemState(expired, undefined, NOW)).toBe('expired')
    expect(redeemState(expired, MONA, NOW)).toBe('expired')
  })

  it('says accepted before run out, and deleted before both', () => {
    const accepted = { ...LINK, validUntil: new Date('2027-01-09T12:00:00Z'), redeemedAt: NOW }
    expect(redeemState(accepted, 'bibi-id', NOW)).toBe('accepted')
    expect(redeemState({ ...accepted, deletedAt: NOW }, 'bibi-id', NOW)).toBe('deleted')
  })
})

describe('greetingParts', () => {
  it('takes the line off the memo, with the one line break after it', () => {
    expect(greetingParts('Danke!\nFür die Blumen.', 'Danke!')).toEqual({
      line: 'Danke!',
      words: 'Für die Blumen.',
    })
    expect(greetingParts('Danke!', 'Danke!')).toEqual({ line: 'Danke!', words: '' })
  })

  it('keeps the memo whole where it does not begin with the line', () => {
    expect(greetingParts('Für die Blumen.', 'Danke!')).toEqual({
      line: null,
      words: 'Für die Blumen.',
    })
    expect(greetingParts('Danke! Für die Blumen.', 'Danke!').line).toBeNull()
    expect(greetingParts('Danke', null)).toEqual({ line: null, words: 'Danke' })
  })
})

describe('waitedDays', () => {
  it('counts the days the link was open, rounded over an hour of summer time', () => {
    expect(waitedDays(LINK)).toBe(14)
    expect(waitedDays({ ...LINK, validUntil: new Date('2027-01-15T11:00:00Z') })).toBe(14)
  })
})

describe('the redeem page of another community', () => {
  const WIEN = {
    foreign: true,
    uuid: 'w',
    name: 'Wien',
    description: '',
    url: 'https://wien.example/api/',
  }

  it('has the code and the community of the link, without the api path', () => {
    expect(redeemAddressIn(WIEN, 'c0ffee', 'home-uuid')).toBe(
      'https://wien.example/redeem/c0ffee?codeCommunityUuid=home-uuid',
    )
    expect(
      redeemAddressIn({ ...WIEN, url: 'https://graz.example/api' }, 'c0ffee', 'h'),
    ).toStartWith('https://graz.example/redeem/')
  })
})
