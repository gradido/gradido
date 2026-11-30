import { currentBalance } from 'core'
import { dbFindUserRoleByGradidoId, drizzleDb } from 'database'
import { Elysia, status } from 'elysia'
import * as v from 'valibot'
import { decode } from '@/auth/JWT'
import { RIGHTS } from '@/auth/RIGHTS'
import { roleOfHolder } from '@/auth/ROLES'

/**
 * The member's balance as it stands now, at GET /api/balance: the same figure as `balance` of
 * the GraphQL query `balance` (BalanceResolver), so the wallet can ask for it often.
 *
 * Cheap on purpose: no GraphQL, no GDT, no counts, and the session token is checked but no new
 * one is handed out -- the wallet's session runs out as if this request had not been made.
 * The right is RIGHTS.BALANCE, held by the role of the member's role row like isAuthorized does.
 * The two restrictions isAuthorized adds (unconfirmed address, project account) do not cover
 * BALANCE, so neither the address nor the account is loaded here.
 *
 * The member with their role, then currentBalance (core): in one transaction, so all of it
 * reads the same state of the data on one connection. Plain `begin`: a transaction config costs
 * a round trip of its own (`set transaction ...`), and MariaDB's default is repeatable read
 * anyway.
 */
export const balanceRoutes = new Elysia().get(
  '/api/balance',
  async ({ request, set }) => {
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
    const gradidoId = token ? decode(token) : null
    if (!gradidoId) {
      return status(401, 'Unauthorized')
    }
    const balance = await drizzleDb().transaction(async (tx) => {
      const user = await dbFindUserRoleByGradidoId(gradidoId, tx)
      if (
        !user ||
        !roleOfHolder({ role: user.role, supportDuty: user.supportDuty ?? false }).hasRight(
          RIGHTS.BALANCE,
        )
      ) {
        return null
      }
      return currentBalance(user.id, new Date(), tx)
    })
    if (!balance) {
      return status(401, 'Unauthorized')
    }
    set.headers['cache-control'] = 'no-store'
    return { balance: balance.toString() }
  },
  { response: { 200: v.object({ balance: v.string() }), 401: v.string() } },
)
