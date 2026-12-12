// AI-GENERATED — not an architecture reference
// The admin interface on this origin, as on every deployment: both apps keep the one token.
import { describe, expect, it, mock } from 'bun:test'
import { location } from '../../test/browserStub'
import { BIBI, member, tokenOf } from '../../test/member'

Object.assign(location, {
  href: 'https://gradido.example/overview',
  origin: 'https://gradido.example',
})
mock.module('@frontend/config', () => ({
  default: { ADMIN_AUTH_URL: 'https://gradido.example/admin/authenticate?token=' },
}))
const request = mock()
mock.module('@/graphql/client', () => ({ request }))
const { adminAddress, isAdminShareOrigin, toAdmin } = await import('./admin')
const { session } = await import('@/data/Session')

describe('the admin interface on this origin', () => {
  it('shares it', () => {
    expect(isAdminShareOrigin).toBe(true)
  })

  // it reads the token from localStorage: an empty `token=` would say there is none
  it('is given no token in its address', () => {
    expect(adminAddress('tok', null)).toBe('https://gradido.example/admin/authenticate')
    expect(adminAddress('tok', '/creation-confirm')).toBe(
      'https://gradido.example/admin/authenticate?redirect=%2Fcreation-confirm',
    )
  })

  // signing out here would sign the admin interface out as well
  it('is gone to, and nobody signed out', () => {
    session.updateToken(tokenOf(BIBI))
    session.set({ ...session.state, member: { ...member(BIBI), role: 'ADMIN' } })
    toAdmin()
    expect(location.assign).toHaveBeenCalledWith('https://gradido.example/admin/authenticate')
    expect(request).not.toHaveBeenCalled()
    expect(session.authToken?.token).toBe(tokenOf(BIBI))
  })
})
