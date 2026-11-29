// AI-GENERATED — not an architecture reference
// The admin interface on this origin, as on every deployment: both apps keep the one token.
import { describe, expect, it, mock } from 'bun:test'
import { location } from '../../test/browserStub'

Object.assign(location, {
  href: 'https://gradido.example/overview',
  origin: 'https://gradido.example',
})
mock.module('@frontend/config', () => ({
  default: { ADMIN_AUTH_URL: 'https://gradido.example/admin/authenticate?token=' },
}))
const { adminAddress, goBackToAdmin, isAdminShareOrigin } = await import('./admin')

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
    const signOutTo = mock()
    goBackToAdmin('tok', null, signOutTo)
    expect(location.assign).toHaveBeenCalledWith('https://gradido.example/admin/authenticate')
    expect(signOutTo).not.toHaveBeenCalled()
  })
})
