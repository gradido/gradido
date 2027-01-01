// AI-GENERATED — not an architecture reference
// The admin interface on another origin, as in development: the token goes in the address.
// On one origin: admin.sameOrigin.test.ts.
import { beforeEach, describe, expect, it, mock } from 'bun:test'
import { location } from '../../test/browserStub'
import { BIBI, member, tokenOf } from '../../test/member'

Object.assign(location, {
  href: 'https://wallet.example/overview',
  origin: 'https://wallet.example',
})
mock.module('@frontend/config', () => ({
  default: { ADMIN_AUTH_URL: 'https://admin.example/admin/authenticate?token=' },
}))
// the sign-out tells the server first
const restRequest = mock(() => Promise.resolve({ success: true, value: { signedOut: true } }))
mock.module('@/rest/client', () => ({ restRequest, restClient: {} }))
const close = mock()
Object.assign(window, { close })
const { adminAddress, isAdminShareOrigin, isMapWindowOfAdmin, toAdmin } = await import('./admin')
const { session } = await import('@/data/Session')
const { adminLastRoute } = await import('@/store/AdminLastRoute')

/** A moderator signed in, who came from `back` of the admin interface. */
const moderatorFrom = (back: string) => {
  session.updateToken(tokenOf(BIBI))
  session.set({ ...session.state, member: { ...member(BIBI), role: 'ADMIN' } })
  adminLastRoute.remember(back)
}

// the admin interface behind the window it opened, or nothing
const openedBy = (pathname: string | null, origin = 'https://admin.example') =>
  Object.assign(window, {
    name: pathname ? 'gradido-wallet-map' : '',
    opener: pathname ? { closed: false, location: { origin, pathname } } : null,
  })

beforeEach(() => {
  location.assign.mockClear()
  close.mockClear()
  restRequest.mockClear()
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

  // the token goes along to the admin interface: put away here, the server is not asked
  it('is gone to, signed out here', async () => {
    moderatorFrom('/creation-confirm')
    toAdmin()
    await new Promise((resolve) => setTimeout(resolve))
    expect(restRequest).not.toHaveBeenCalled()
    expect(location.assign).toHaveBeenCalledWith(
      `https://admin.example/admin/authenticate?token=${tokenOf(BIBI)}&redirect=%2Fcreation-confirm`,
    )
    expect(session.authToken).toBeNull()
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
    moderatorFrom('/creation-confirm')
    openedBy('/admin/creation-confirm')
    toAdmin()
    expect(close).toHaveBeenCalledTimes(1)
    expect(restRequest).not.toHaveBeenCalled()
    expect(location.assign).not.toHaveBeenCalled()
  })
})
