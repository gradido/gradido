// AI-GENERATED — not an architecture reference
import { describe, expect, it } from 'bun:test'
import '../../test/browserStub'
import { BIBI, BOB, member } from '../../test/member'

const { loginL: login, logout } = await import('@/data/Session')
const { adminLastRoute, AdminLastRoute } = await import('./AdminLastRoute')

describe("the admin's page", () => {
  it('is kept for the member signed in, and offered to nobody else', () => {
    login(member(BIBI))
    expect(adminLastRoute.remember('/creation-confirm')).toBe(true)
    expect(adminLastRoute.get()).toBe('/creation-confirm')
    // after a reload
    expect(new AdminLastRoute().get()).toBe('/creation-confirm')
    login(member(BOB))
    expect(adminLastRoute.get()).toBeNull()
  })

  it('is kept for nobody where nobody is signed in', () => {
    adminLastRoute.set(null)
    logout()
    expect(adminLastRoute.remember('/creation-confirm')).toBe(false)
    expect(adminLastRoute.state).toBeNull()
  })

  // the address of another site, as a link may carry it (data/Path.schema.test.ts for the rest)
  it.each([['//evil.example'], [''], [null]])('is never %p', (back) => {
    login(member(BIBI))
    adminLastRoute.set(null)
    expect(adminLastRoute.remember(back)).toBe(false)
    expect(adminLastRoute.get()).toBeNull()
  })
})
