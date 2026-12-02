// AI-GENERATED — not an architecture reference
import { AppDatabase } from 'database'
import { Elysia, status } from 'elysia'
import { decode } from '@/auth/JWT'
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
 * Cheaper than isAuthorized on purpose: one query for the role, and no new token is handed out, so
 * the wallet's session runs out as if the request had not been made. Not covered: the dlt-connector,
 * and the two deny-lists isAuthorized lays over the role, which need the address and the account
 * loaded -- a route asking for such a right fails when it is defined.
 */
export const authGuard = new Elysia({ name: 'authGuard' }).macro({
  rights: (rights: RIGHTS[]) => {
    const restricted = rights.filter(
      (right) =>
        RESTRICTED_WHILE_UNCONFIRMED.includes(right) ||
        RESTRICTED_FOR_PROJECT_ACCOUNT.includes(right),
    )
    if (restricted.length) {
      throw new Error(`authGuard does not check the restrictions of ${restricted.join(', ')}`)
    }
    return {
      async resolve({ request }) {
        const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
        const gradidoId = token ? decode(token) : null
        const member =
          gradidoId && (await AppDatabase.getInstance().users.roleByGradidoId(gradidoId))
        if (!member) {
          return status(401, 'Unauthorized')
        }
        const role = roleOfHolder(member)
        if (!rights.every((right) => role.hasRight(right))) {
          return status(401, 'Unauthorized')
        }
        return { member: { id: member.id, gradidoId: gradidoId as string, role } }
      },
    }
  },
})
