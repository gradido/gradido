import CONFIG from '@frontend/config'
import { SessionStateType, session } from '@/data/Session'
import { adminLastRoute } from '@/store/AdminLastRoute'
import { passwordConfirmation } from '@/store/passwordConfirmation'

/** Whether the admin interface is on this origin: the two apps then share the token in localStorage. */
export const isAdminShareOrigin = new URL(CONFIG.ADMIN_AUTH_URL).origin === location.origin
// the name the admin interface gives the window it opens beside itself for the map
const MAP_WINDOW = 'gradido-wallet-map'

/**
 * The address that signs this moderator in to the admin interface and lands them on `back`
 * (`redirect`, admin/src/router/pageAfterSignIn.ts). The token goes in it only where the apps
 * share no origin (admin/src/utils/authToken.ts, `takeHandedOverToken`).
 */
export function adminAddress(token: string, back: string | null) {
  const adminAuthUrl = new URL(CONFIG.ADMIN_AUTH_URL)
  // on one origin the admin interface reads the token from localStorage: none in the address
  if (isAdminShareOrigin) {
    adminAuthUrl.searchParams.delete('token')
  } else {
    adminAuthUrl.searchParams.set('token', token)
  }
  if (back) {
    adminAuthUrl.searchParams.set('redirect', back)
  }
  return adminAuthUrl.href
}

/**
 * Whether this is the window the admin interface opened beside itself (the map), with that
 * admin interface still behind it: then going back is closing it.
 */
export function isMapWindowOfAdmin() {
  const parentTab = window.opener as Window | null
  if (window.name !== MAP_WINDOW || !parentTab || parentTab.closed) {
    return false
  }
  const adminAuthUrl = new URL(CONFIG.ADMIN_AUTH_URL)
  // '/admin/authenticate' -> '/admin/': everything under it is the admin interface
  const adminUrl = adminAuthUrl.pathname.replace(/[^/]*$/, '')
  try {
    return (
      adminUrl !== '/' &&
      parentTab.location.origin === adminAuthUrl.origin &&
      `${parentTab.location.pathname}/`.startsWith(adminUrl)
    )
  } catch {
    // another origin behind: not the admin interface that opened this window
    return false
  }
}

/**
 * Back to the admin interface, for the bar and for the menu entry alike: the window the admin
 * interface opened closes; anywhere else the wallet goes there, to the page the moderator came
 * from. Signed out only where the admin interface is on another origin: there the token went in
 * the address, and on one origin signing out here would sign the admin interface out too.
 * The admin interface for a moderator: to the page they came from, else to its start.
 */
export async function toAdmin() {
  // the admin interface takes the token of the hour only, not the device's long-lived sign-in
  if (
    session.getSessionStateType() === SessionStateType.Lite &&
    !(await passwordConfirmation.ask())
  ) {
    return
  }
  const back = adminLastRoute.get()
  const token = session.validToken()
  if (session.getSessionStateType() !== SessionStateType.Full || !token) {
    throw new Error(`called to admin without correct session`)
  }

  adminLastRoute.set(null)
  if (isMapWindowOfAdmin()) {
    window.close()
    return
  }
  const address = adminAddress(token, back)
  if (isAdminShareOrigin) {
    location.assign(address)
  } else {
    session.revoke(token, address)
  }
}
