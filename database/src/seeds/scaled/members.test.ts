import { describe, expect, it } from 'bun:test'
import { Uuid } from 'shared'
import { AccountState } from '../../enum'
import { buildForeignMembers, buildScaledMembers } from './members'
import { ACCOUNT_STATES } from './profile'
import { SeedRandom } from './random'

const START = new Date('2020-01-01')
const NOW = new Date('2026-01-01')
const FIRST_ID = 107

describe('buildScaledMembers', () => {
  const { users } = buildScaledMembers(
    new SeedRandom(1),
    0,
    5_000,
    5_000,
    FIRST_ID,
    Uuid.v4(),
    START,
    NOW,
  )

  it('draws every local state', () => {
    for (const [state] of ACCOUNT_STATES) {
      expect(users.some((user) => user.accountState === state)).toBe(true)
    }
  })

  it('has an activated member registered before vouch for each partly activated one', () => {
    const vouchedFor = users.filter(
      (user) => user.accountState === AccountState.PARTLY_ACTIVATED_GUARANTOR,
    )
    for (const user of vouchedFor) {
      expect(user).toMatchObject({ emailChecked: false, password: true })
      const guarantor = users[user.referrerId! - FIRST_ID]
      expect(guarantor.accountState).toBe(AccountState.ACTIVATED)
      expect(guarantor.createdAt!.getTime()).toBeLessThan(user.createdAt!.getTime())
    }
  })
})

describe('buildForeignMembers', () => {
  it('gives every one an alias of their own', () => {
    const members = buildForeignMembers(new SeedRandom(1), 500, Uuid.v4(), START, NOW)
    expect(new Set(members.map((member) => member.alias)).size).toBe(500)
  })
})
