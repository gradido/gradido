import { dbFindLiteSession, dbTouchLiteSession, LiteSession, usersRepro } from 'database'
import { Elysia, status } from 'elysia'
import { decode, renew } from '@/auth/JWT'
import {
  isLiteToken,
  liteRole,
  liteSessionNeedsTouch,
  liteSessionUsedSince,
  liteTokenHash,
} from '@/auth/LiteSession'
import { RESTRICTED_FOR_PROJECT_ACCOUNT } from '@/auth/RESTRICTED_FOR_PROJECT_ACCOUNT'
import { RESTRICTED_WHILE_UNCONFIRMED } from '@/auth/RESTRICTED_WHILE_UNCONFIRMED'
import { RIGHTS } from '@/auth/RIGHTS'
import { roleOfHolder } from '@/auth/ROLES'

/**
 * The rights of a route, as `@Authorized([...])` gives them to a resolver: `.use(authGuard)`, then
 * `{ rights: [RIGHTS.X] }` in the route's options. The session token (Authorization: Bearer) has to
 * verify, its member to be one of this community, and the role of their role row to hold every
 * right (roleOfHolder, as isAuthorized). Else 401. The handler gets `member` (id, gradidoId, role).
 *
 * As isAuthorized, the answer carries the token's successor in the `token` header. A route the
 * wallet asks on its own, without the member doing anything, opts out with
 * `{ rights: { rights: [RIGHTS.X], renew: false } }`: else an open tab keeps the session alive.
 *
 * A device's long-lived sign-in ("Angemeldet bleiben", LiteSession.ts) reaches a route as it
 * reaches a resolver: with the rights of LITE_RIGHTS only, and a request of the member counts as a
 * use of it, one with `renew: false` does not.
 *
 * Cheaper than isAuthorized on purpose: one query for the role. Not covered: the dlt-connector,
 * and the two deny-lists isAuthorized lays over the role, which need the address and the account
 * loaded -- a route asking for such a right fails when it is defined.
 */
export const authGuard = new Elysia({ name: 'authGuard' }).macro({
  rights: (options: RIGHTS[] | { rights: RIGHTS[]; renew: boolean }) => {
    const { rights, renew: renewToken } = Array.isArray(options)
      ? { rights: options, renew: true }
      : options
    const restricted = rights.filter(
      (right) =>
        RESTRICTED_WHILE_UNCONFIRMED.includes(right) ||
        RESTRICTED_FOR_PROJECT_ACCOUNT.includes(right),
    )
    if (restricted.length) {
      throw new Error(`authGuard does not check the restrictions of ${restricted.join(', ')}`)
    }
    return {
      async resolve({ request, set }) {
        const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
        const now = new Date()
        let gradidoId: string | null = null
        let successor: string | undefined
        let lite: LiteSession | undefined
        if (token && isLiteToken(token)) {
          const found = await dbFindLiteSession(liteTokenHash(token), liteSessionUsedSince(now))
          lite = found.success ? found.value : undefined
          gradidoId = lite?.gradidoId ?? null
        } else if (token && renewToken) {
          const renewed = renew(token)
          if (renewed.success) {
            gradidoId = renewed.value.subject
            successor = renewed.value.token
          }
        } else if (token) {
          gradidoId = decode(token)
        }
        const member = gradidoId && (await usersRepro().roleByGradidoId(gradidoId))
        if (!member) {
          return status(401, 'Unauthorized')
        }
        const role = lite ? liteRole(roleOfHolder(member)) : roleOfHolder(member)
        if (!rights.every((right) => role.hasRight(right))) {
          return status(401, 'Unauthorized')
        }
        if (lite && renewToken && liteSessionNeedsTouch(lite.lastUsedAt, now)) {
          await dbTouchLiteSession(lite.id, now)
        }
        // sent only once the rights hold, as isAuthorized does
        if (successor) {
          set.headers.token = successor
        }
        return { member: { id: member.id, gradidoId: gradidoId as string, role } }
      },
    }
  },
})
