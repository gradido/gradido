import { usersRepro } from 'database'
import { Elysia } from 'elysia'
import * as v from 'valibot'
import { RIGHTS } from '@/auth/RIGHTS'
import { authGuard } from '../authGuard'

/**
 * The member's balance as it stands now, at GET /api/balance: the same figure as `balance` of
 * the GraphQL query `balance` (BalanceResolver), so the wallet can ask for it often.
 *
 * Cheap on purpose: no GraphQL, no GDT, no counts, and no new session token: the wallet asks
 * for it on its own, which must not keep the session alive.
 */
export const balanceRoutes = new Elysia().use(authGuard).get(
  '/api/balance',
  async ({ member, set }) => {
    const { balance } = await usersRepro().currentBalance(member.id, new Date())
    set.headers['cache-control'] = 'no-store'
    return { balance: balance.toString() }
  },
  {
    rights: { rights: [RIGHTS.BALANCE], renew: false },
    response: { 200: v.object({ balance: v.string() }), 401: v.string() },
  },
)
