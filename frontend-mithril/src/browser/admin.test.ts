// AI-GENERATED — not an architecture reference
// The admin interface on another origin, as in development: the token goes in the address.
// On one origin: admin.sameOrigin.test.ts.
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { location } from '../../test/browserStub'

Object.assign(location, {
  href: 'https://wallet.example/overview',
  origin: 'https://wallet.example',
})
mock.module('@frontend/config', () => ({
  default: { ADMIN_AUTH_URL: 'https://admin.example/admin/authenticate?token=' },
}))
const close = mock()
Object.assign(window, { close })
const { adminAddress, goBackToAdmin, isAdminShareOrigin, isMapWindowOfAdmin } = await import(
  './admin'
)

// the admin interface behind the window it opened, or nothing
const openedBy = (pathname: string | null, origin = 'https://admin.example') =>
  Object.assign(window, {
    name: pathname ? 'gradido-wallet-map' : '',
    opener: pathname ? { closed: false, location: { origin, pathname } } : null,
  })

beforeEach(() => {
  location.assign.mockClear()
  close.mockClear()
  openedBy(null)
})

describe('the admin interface on another origin', () => {
  it('is no origin shared', () => {
    expect(isAdminShareOrigin).toBe(false)
  })

  it('is given the token in its address, and the page to land on behind it', () => {
    expect(adminAddress('the/token', null)).toBe(
      'https://admin.example/admin/authenticate?token=the%2Ftoken',
    )
    expect(adminAddress('tok', '/user?query=bibi')).toBe(
      'https://admin.example/admin/authenticate?token=tok&redirect=%2Fuser%3Fquery%3Dbibi',
    )
  })

  it('is gone to, signed out here', () => {
    const signOutTo = mock()
    goBackToAdmin('tok', '/creation-confirm', signOutTo)
    expect(signOutTo).toHaveBeenCalledWith(
      'https://admin.example/admin/authenticate?token=tok&redirect=%2Fcreation-confirm',
    )
    expect(location.assign).not.toHaveBeenCalled()
  })
})

describe('the window the admin interface opened for the map', () => {
  it.each([['/admin/'], ['/admin'], ['/admin/creation-confirm']])(
    'is told where the window behind shows %s',
    (pathname) => {
      openedBy(pathname)
      expect(isMapWindowOfAdmin()).toBe(true)
    },
  )

  it.each([
    ['a page of the wallet behind it', '/overview', 'https://admin.example'],
    ['another origin behind it', '/admin/', 'https://wallet.example'],
  ])('is not told for %s', (_name, pathname, origin) => {
    openedBy(pathname, origin)
    expect(isMapWindowOfAdmin()).toBe(false)
  })

  it('closes on the way back, and signs nobody out', () => {
    openedBy('/admin/creation-confirm')
    const signOutTo = mock()
    goBackToAdmin('tok', '/creation-confirm', signOutTo)
    expect(close).toHaveBeenCalledTimes(1)
    expect(signOutTo).not.toHaveBeenCalled()
  })
})
